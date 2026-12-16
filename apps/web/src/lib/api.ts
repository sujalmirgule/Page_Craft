import { recordDiagnosticEvent } from './diagnostics';

const rawEnvApiUrl = String((import.meta as any).env?.VITE_API_URL || '').trim();
const isDevBuild = Boolean((import.meta as any).env?.DEV);

// Never allow hardcoded localhost fallback in production bundles; default to same-origin '/api/v1'.
const API_BASE =
  rawEnvApiUrl && (isDevBuild || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawEnvApiUrl))
    ? rawEnvApiUrl.replace(/\/+$/, '')
    : '/api/v1';

const DEFAULT_REQUEST_TIMEOUT_MS = 20000;

export function getApiBaseUrl(): string {
  return API_BASE;
}

export function getRealtimeBaseUrl(): string {
  const rawWs = String((import.meta as any).env?.VITE_REALTIME_WS_URL || '').trim();
  if (rawWs && (isDevBuild || !/^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(rawWs))) {
    return rawWs.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }
  return 'ws://localhost:4002';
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

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
  endpointPath = url
): Promise<Response> {
  const controller = new AbortController();
  const timer =
    typeof window !== 'undefined' && timeoutMs > 0
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new ApiError(
        408,
        'REQUEST_TIMEOUT',
        'The request timed out while waiting for the Pagecraft server. Please retry.'
      );
      recordDiagnosticEvent({
        code: timeoutErr.code,
        message: timeoutErr.message,
        endpoint: endpointPath,
        status: 408,
      });
      throw timeoutErr;
    }

    const networkErr = new ApiError(
      0,
      'NETWORK_UNAVAILABLE',
      `Cannot connect to Pagecraft API (${API_BASE}). Verify that the backend API server is running and reachable.`
    );
    if (endpointPath !== '/auth/me' && endpointPath !== '/auth/refresh') {
      recordDiagnosticEvent({
        code: networkErr.code,
        message: networkErr.message,
        endpoint: endpointPath,
        status: 0,
      });
    }
    throw networkErr;
  } finally {
    if (timer !== null && typeof window !== 'undefined') {
      window.clearTimeout(timer);
    }
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const resp = await fetchWithTimeout(
        `${API_BASE}/auth/refresh`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        },
        10000,
        '/auth/refresh'
      );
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
    timeoutMs?: number;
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

    return fetchWithTimeout(
      `${API_BASE}${path}`,
      {
        method: options.method || 'GET',
        credentials: 'include',
        headers,
        ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      },
      options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
      path
    );
  };

  let resp = await execute(options.token);
  if (
    resp.status === 401 &&
    !options.skipAuthRetry &&
    path !== '/auth/login' &&
    path !== '/auth/register' &&
    path !== '/auth/refresh'
  ) {
    const renewed = await tryRefreshAccessToken();
    if (renewed) {
      resp = await execute(renewed);
    } else {
      throw new ApiError(
        401,
        'AUTH_EXPIRED',
        'Your session has expired. Please sign in again to continue.'
      );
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
    const code = json?.error?.code || (resp.status === 401 ? 'AUTH_EXPIRED' : `HTTP_${resp.status}`);
    const msg =
      json?.error?.message ||
      (resp.status === 401
        ? 'Authentication required or session expired. Please sign in again.'
        : resp.statusText || 'Request failed');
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
  const executeDownload = (tokenOverride?: string | null) => {
    const authToken = tokenOverride !== undefined ? tokenOverride : inMemoryAccessToken;
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return fetchWithTimeout(
      `${API_BASE}${path}`,
      {
        method: 'GET',
        credentials: 'include',
        headers,
      },
      30000,
      path
    );
  };

  let resp = await executeDownload();
  if (resp.status === 401) {
    const renewed = await tryRefreshAccessToken();
    if (renewed) {
      resp = await executeDownload(renewed);
    } else {
      throw new ApiError(401, 'AUTH_EXPIRED', 'Your session has expired. Please sign in again.');
    }
  }

  if (!resp.ok) {
    let errCode = `HTTP_${resp.status}`;
    let errMsg = resp.statusText || 'Download failed';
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
