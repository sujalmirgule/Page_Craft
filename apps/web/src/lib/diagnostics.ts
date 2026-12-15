export interface SanitizedDiagnosticEvent {
  code: string;
  message: string;
  endpoint?: string;
  status?: number;
  feature?: string;
  timestamp: string;
}

const MAX_EVENTS = 8;
const buffer: SanitizedDiagnosticEvent[] = [];

function cleanMessage(raw: string): string {
  return String(raw || '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[TOKEN_REDACTED]')
    .replace(/(?:password|secret|token|cookie|api_key)\s*[:=]\s*[^\s,;]+/gi, '[SECRET_REDACTED]')
    .slice(0, 220);
}

export function recordDiagnosticEvent(event: Omit<SanitizedDiagnosticEvent, 'timestamp'>): void {
  const sanitized: SanitizedDiagnosticEvent = {
    code: cleanMessage(event.code || 'CLIENT_ERROR').slice(0, 60),
    message: cleanMessage(event.message || 'Operation failed'),
    ...(event.endpoint ? { endpoint: event.endpoint.split('?')[0].slice(0, 120) } : {}),
    ...(typeof event.status === 'number' ? { status: event.status } : {}),
    ...(event.feature ? { feature: event.feature.slice(0, 60) } : {}),
    timestamp: new Date().toISOString(),
  };

  buffer.push(sanitized);
  if (buffer.length > MAX_EVENTS) {
    buffer.shift();
  }
}

export function getRecentDiagnostics(): SanitizedDiagnosticEvent[] {
  return [...buffer];
}

export function clearDiagnostics(): void {
  buffer.length = 0;
}
