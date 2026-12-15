import { recordDiagnosticEvent } from './diagnostics';

const API_BASE =
  (import.meta as any).env?.VITE_API_URL || 'http://localhost:4000/api/v1';

export function getApiBaseUrl(): string {
  return API_BASE;
}

export function getRealtimeBaseUrl(): string {
  return (import.meta as any).env?.VITE_REALTIME_WS_URL || 'ws://localhost:4002';
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const resp = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!resp.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const json = await resp.json();
      const nextToken = json?.data?.accessToken || null;
      inMemoryAccessToken = nextToken;
      return nextToken;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
    skipAuthRetry?: boolean;
  } = {}
): Promise<T> {
  const execute = async (tokenOverride?: string | null) => {
    const authToken = tokenOverride !== undefined ? tokenOverride : inMemoryAccessToken;
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    return fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      credentials: 'include',
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  };

  let resp = await execute(options.token);
  if (resp.status === 401 && !options.skipAuthRetry && path !== '/auth/login' && path !== '/auth/register' && path !== '/auth/refresh') {
    const renewed = await tryRefreshAccessToken();
    if (renewed) {
      resp = await execute(renewed);
    }
  }

  const text = await resp.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!resp.ok) {
    const code = json?.error?.code || `HTTP_${resp.status}`;
    const msg = json?.error?.message || resp.statusText || 'Request failed';
    if (resp.status >= 400 && path !== '/auth/me' && path !== '/auth/refresh') {
      recordDiagnosticEvent({
        code,
        message: msg,
        endpoint: path,
        status: resp.status,
      });
    }
    throw new ApiError(resp.status, code, msg, json?.error?.details);
  }

  return (json?.data !== undefined ? json.data : json) as T;
}

export async function downloadProtectedBinary(path: string, filename: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  const resp = await fetch(`${API_BASE}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers,
  });

  if (!resp.ok) {
    let errCode = `HTTP_${resp.status}`;
    let errMsg = resp.statusText;
    try {
      const json = await resp.json();
      errCode = json?.error?.code || errCode;
      errMsg = json?.error?.message || errMsg;
    } catch {
      // keep status text
    }
    throw new ApiError(resp.status, errCode, errMsg);
  }

  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
