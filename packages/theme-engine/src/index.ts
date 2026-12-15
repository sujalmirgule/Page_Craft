import type { BlockSchema, BreakpointKey, ResponsiveValue, ThemeConfig } from '@pagecraft/types';

export const FONT_PAIRINGS = [
  { name: 'Inter (Modern Sans)', value: 'Inter, system-ui, sans-serif' },
  { name: 'JetBrains Mono (Technical Mono)', value: 'JetBrains Mono, monospace' },
  { name: 'Playfair Display (Editorial Serif)', value: 'Playfair Display, Georgia, serif' },
  { name: 'Plus Jakarta Sans (Geometric Sans)', value: 'Plus Jakarta Sans, sans-serif' }
] as const;

export const RADIUS_MAP: Record<ThemeConfig['borderRadius'], string> = {
  none: '0px',
  sm: '4px',
  md: '8px',
  lg: '16px',
  full: '9999px'
};

export const COLOR_PALETTE_PRESETS = [
  {
    id: 'cyber-dark',
    name: 'Cyber Dark (Default)',
    palette: {
      primary: '#0ea5e9',
      secondary: '#64748b',
      background: '#090d16',
      surface: '#0f172a',
      text: '#f8fafc'
    }
  },
  {
    id: 'emerald-slate',
    name: 'Emerald Slate',
    palette: {
      primary: '#10b981',
      secondary: '#475569',
      background: '#0b111a',
      surface: '#111c2a',
      text: '#f1f5f9'
    }
  },
  {
    id: 'minimal-light',
    name: 'Minimal Light',
    palette: {
      primary: '#2563eb',
      secondary: '#94a3b8',
      background: '#ffffff',
      surface: '#f8fafc',
      text: '#0f172a'
    }
  }
] as const;

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: ThemeConfig;
}

export interface ThemeUpdateInput {
  presetId?: string;
  fontFamily?: string;
  colorPalette?: Partial<ThemeConfig['colorPalette']>;
  borderRadius?: ThemeConfig['borderRadius'];
  darkMode?: boolean;
}

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  fontFamily: 'Inter, system-ui, sans-serif',
  colorPalette: { ...COLOR_PALETTE_PRESETS[0].palette },
  borderRadius: 'md',
  darkMode: true,
};

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'cyber-dark',
    name: 'Cyber Dark',
    description: 'High-contrast dark engineering theme with crisp cyan accents.',
    theme: {
      fontFamily: 'Inter, system-ui, sans-serif',
      colorPalette: { ...COLOR_PALETTE_PRESETS[0].palette },
      borderRadius: 'md',
      darkMode: true,
    },
  },
  {
    id: 'emerald-slate',
    name: 'Emerald Slate',
    description: 'Deep slate surfaces paired with restrained emerald highlights.',
    theme: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      colorPalette: { ...COLOR_PALETTE_PRESETS[1].palette },
      borderRadius: 'lg',
      darkMode: true,
    },
  },
  {
    id: 'minimal-light',
    name: 'Minimal Light',
    description: 'Clean architectural light theme for editorial & product resumes.',
    theme: {
      fontFamily: 'Inter, system-ui, sans-serif',
      colorPalette: { ...COLOR_PALETTE_PRESETS[2].palette },
      borderRadius: 'sm',
      darkMode: false,
    },
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    description: 'Warm ink-and-paper typography using Playfair Display headings.',
    theme: {
      fontFamily: 'Playfair Display, Georgia, serif',
      colorPalette: {
        primary: '#0f766e',
        secondary: '#6b7280',
        background: '#fafaf9',
        surface: '#f5f5f4',
        text: '#1c1917',
      },
      borderRadius: 'sm',
      darkMode: false,
    },
  },
  {
    id: 'monochrome-tech',
    name: 'Monochrome Terminal',
    description: 'Technical monospace layout with sharp corners and muted slate palette.',
    theme: {
      fontFamily: 'JetBrains Mono, monospace',
      colorPalette: {
        primary: '#38bdf8',
        secondary: '#71717a',
        background: '#09090b',
        surface: '#18181b',
        text: '#f4f4f5',
      },
      borderRadius: 'none',
      darkMode: true,
    },
  },
] as const;

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_FONT_PATTERN = /^[a-zA-Z0-9\s,'"-]{1,100}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_PATTERN.test(value.trim());
}

export function isSafeFontFamily(value: string): boolean {
  return SAFE_FONT_PATTERN.test(value.trim());
}

export function getColorPalettePresetById(id: string) {
  return COLOR_PALETTE_PRESETS.find((preset) => preset.id === id);
}

export function getThemePresetById(id: string): ThemePreset | undefined {
  return THEME_PRESETS.find((preset) => preset.id === id);
}

/**
 * Pure non-mutating theme resolver.
 * Applies an optional preset baseline followed by explicit field/palette overrides.
 */
export function resolveThemeConfig(
  currentTheme: ThemeConfig | undefined,
  update: ThemeUpdateInput
): ThemeConfig {
  const baseline = currentTheme
    ? {
        ...currentTheme,
        colorPalette: { ...currentTheme.colorPalette },
      }
    : {
        ...DEFAULT_THEME_CONFIG,
        colorPalette: { ...DEFAULT_THEME_CONFIG.colorPalette },
      };

  let nextBase = baseline;
  if (update.presetId !== undefined) {
    const preset = getThemePresetById(update.presetId);
    if (!preset) {
      throw new Error(`INVALID_THEME_PRESET: Unknown theme preset '${update.presetId}'`);
    }
    nextBase = {
      ...preset.theme,
      colorPalette: { ...preset.theme.colorPalette },
    };
  }

  const nextPalette = { ...nextBase.colorPalette };
  if (update.colorPalette) {
    for (const key of ['primary', 'secondary', 'background', 'surface', 'text'] as const) {
      const candidate = update.colorPalette[key];
      if (candidate !== undefined) {
        if (!isValidHexColor(candidate)) {
          throw new Error(`INVALID_COLOR_VALUE: Color '${key}' must be a valid hex value`);
        }
        nextPalette[key] = candidate;
      }
    }
  }

  let nextFont = nextBase.fontFamily;
  if (update.fontFamily !== undefined) {
    if (!isSafeFontFamily(update.fontFamily)) {
      throw new Error('INVALID_FONT_FAMILY: Font family contains invalid characters');
    }
    nextFont = update.fontFamily.trim();
  }

  return {
    fontFamily: nextFont,
    colorPalette: nextPalette,
    borderRadius: update.borderRadius ?? nextBase.borderRadius,
    darkMode: update.darkMode ?? nextBase.darkMode,
  };
}

/**
 * Applies a named preset to an existing theme without mutating inputs.
 */
export function applyThemePreset(currentTheme: ThemeConfig | undefined, presetId: string): ThemeConfig {
  return resolveThemeConfig(currentTheme, { presetId });
}

export function generateThemeCssVariables(theme: ThemeConfig): Record<string, string> {
  return {
    '--pc-color-primary': theme.colorPalette.primary,
    '--pc-color-secondary': theme.colorPalette.secondary,
    '--pc-color-bg': theme.colorPalette.background,
    '--pc-color-surface': theme.colorPalette.surface,
    '--pc-color-text': theme.colorPalette.text,
    '--pc-font-family': theme.fontFamily,
    '--pc-border-radius': RADIUS_MAP[theme.borderRadius] || '8px',
    '--pc-color-scheme': theme.darkMode ? 'dark' : 'light',
  };
}

export interface BreakpointDefinition {
  id: BreakpointKey;
  label: string;
  minWidth: number;
  maxWidth: number | null;
  previewWidthPx: number | null;
}

export const BREAKPOINT_CONFIG: Record<BreakpointKey, BreakpointDefinition> = {
  desktop: {
    id: 'desktop',
    label: 'Desktop',
    minWidth: 1024,
    maxWidth: null,
    previewWidthPx: null,
  },
  tablet: {
    id: 'tablet',
    label: 'Tablet',
    minWidth: 768,
    maxWidth: 1023,
    previewWidthPx: 768,
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile',
    minWidth: 0,
    maxWidth: 767,
    previewWidthPx: 390,
  },
};

/**
 * Resolves a responsive value using deterministic desktop -> tablet -> mobile fallback.
 * Never mutates the input object.
 */
export function resolveResponsiveValue<T>(
  responsive: ResponsiveValue<T> | undefined,
  breakpoint: BreakpointKey,
  fallback: T
): T {
  if (!responsive) return fallback;
  if (breakpoint === 'mobile') {
    return responsive.mobile ?? responsive.tablet ?? responsive.desktop ?? fallback;
  }
  if (breakpoint === 'tablet') {
    return responsive.tablet ?? responsive.desktop ?? fallback;
  }
  return responsive.desktop ?? fallback;
}

export interface ResolvedBlockResponsiveState {
  breakpoint: BreakpointKey;
  visible: boolean;
  paddingTop: number;
  paddingBottom: number;
  fontSize?: string;
  columns?: number;
}

/**
 * Pure non-mutating responsive block resolver operating on the single canonical portfolio document.
 */
export function resolveBlockResponsiveConfig(
  block: Pick<BlockSchema, 'hidden' | 'padding' | 'visibility' | 'responsive'>,
  breakpoint: BreakpointKey = 'desktop',
  defaultColumns?: Partial<Record<BreakpointKey, number>>
): ResolvedBlockResponsiveState {
  const breakpointVisible = block.visibility?.[breakpoint];
  const visible = !block.hidden && breakpointVisible !== false;

  const paddingTop = resolveResponsiveValue(
    block.responsive?.paddingTop,
    breakpoint,
    block.padding?.top ?? 40
  );
  const paddingBottom = resolveResponsiveValue(
    block.responsive?.paddingBottom,
    breakpoint,
    block.padding?.bottom ?? 40
  );

  const fontSize = block.responsive?.fontSize
    ? resolveResponsiveValue<string | undefined>(block.responsive.fontSize, breakpoint, undefined)
    : undefined;

  const fallbackCols =
    defaultColumns?.[breakpoint] ?? defaultColumns?.tablet ?? defaultColumns?.desktop;
  const columns =
    block.responsive?.columns || fallbackCols !== undefined
      ? resolveResponsiveValue<number | undefined>(block.responsive?.columns, breakpoint, fallbackCols)
      : undefined;

  return {
    breakpoint,
    visible,
    paddingTop,
    paddingBottom,
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(columns !== undefined ? { columns } : {}),
  };
}

/**
 * Computes responsive theme variables adjusted cleanly for the active viewport breakpoint.
 */
export function generateResponsiveThemeTokens(
  theme: ThemeConfig,
  breakpoint: BreakpointKey = 'desktop'
): Record<string, string> {
  const base = generateThemeCssVariables(theme);
  const scaleMap: Record<BreakpointKey, { scale: string; px: string }> = {
    desktop: { scale: '1', px: '24px' },
    tablet: { scale: '0.94', px: '20px' },
    mobile: { scale: '0.88', px: '16px' },
  };
  const cfg = scaleMap[breakpoint];
  return {
    ...base,
    '--pc-type-scale': cfg.scale,
    '--pc-container-px': cfg.px,
  };
}
