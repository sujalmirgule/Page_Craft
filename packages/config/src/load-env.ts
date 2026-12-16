import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface LoadedEnvSummary {
  rootDir: string | null;
  loadedFiles: string[];
}

export interface MongoUriDiagnostic {
  configured: boolean;
  kind: 'atlas' | 'local' | 'custom';
}

function isMonorepoRoot(dir: string): boolean {
  const pkgPath = path.join(dir, 'package.json');
  if (!fs.existsSync(pkgPath)) return false;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return Array.isArray(pkg.workspaces);
  } catch {
    return false;
  }
}

export function findMonorepoRoot(startDir?: string): string | null {
  const candidates = [
    startDir,
    path.dirname(fileURLToPath(import.meta.url)),
    process.cwd(),
  ].filter((d): d is string => Boolean(d));

  for (const base of candidates) {
    let current = path.resolve(base);
    while (true) {
      if (isMonorepoRoot(current)) {
        return current;
      }
      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }
  }
  return null;
}

function unquoteEnvValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseEnvFile(filePath: string): Record<string, string> {
  const parsed: Record<string, string> = {};
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIndex = withoutExport.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = withoutExport.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    const value = unquoteEnvValue(withoutExport.slice(eqIndex + 1));
    if (value.length > 0) {
      parsed[key] = value;
    }
  }
  return parsed;
}

/**
 * Loads environment variables from the monorepo root `.env` (and fills any still-missing
 * non-empty keys from an optional app-local `.env`) without ever overriding existing
 * non-empty variables in `process.env` or letting blank values clobber configured values.
 */
export function loadMonorepoEnv(): LoadedEnvSummary {
  const rootDir = findMonorepoRoot();
  const candidateFiles: string[] = [];

  if (rootDir) {
    const rootEnv = path.join(rootDir, '.env');
    if (fs.existsSync(rootEnv)) candidateFiles.push(rootEnv);
  }

  const cwdEnv = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(cwdEnv) && !candidateFiles.some((f) => path.resolve(f) === cwdEnv)) {
    candidateFiles.push(cwdEnv);
  }

  const loadedFiles: string[] = [];
  for (const filePath of candidateFiles) {
    const entries = parseEnvFile(filePath);
    for (const [key, value] of Object.entries(entries)) {
      if (!process.env[key] || process.env[key]?.trim().length === 0) {
        process.env[key] = value;
      }
    }
    loadedFiles.push(filePath);
  }

  return { rootDir, loadedFiles };
}

/**
 * Classifies a MongoDB URI safely for startup diagnostics without exposing hosts or credentials.
 */
export function describeMongoConnectionUri(uri?: string): MongoUriDiagnostic {
  const trimmed = uri?.trim();
  if (!trimmed) {
    return { configured: false, kind: 'local' };
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('mongodb+srv://') || lower.includes('.mongodb.net')) {
    return { configured: true, kind: 'atlas' };
  }
  if (
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('[::1]')
  ) {
    return { configured: true, kind: 'local' };
  }
  return { configured: true, kind: 'custom' };
}
