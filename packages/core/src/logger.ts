/** Lokaal logboek (alleen in het geheugen en op dit apparaat); nooit een netwerkverzoek en nooit gevoelige waarden. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  at: string;
  level: LogLevel;
  scope: string;
  message: string;
  context?: Record<string, unknown>;
}

const MAX_ENTRIES = 200;
const SENSITIVE_KEY = /pass|wachtwoord|secret|token|key|sleutel|code|auth|cookie|email|mail/i;
const REDACTED = '[verborgen]';
const entries: LogEntry[] = [];
const listeners = new Set<(entry: LogEntry) => void>();

/** Verbergt waarden onder gevoelige sleutels en kapt diepe of lange waarden af. */
export function redact(value: unknown, depth = 0): unknown {
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (typeof value === 'string') return value.length > 300 ? `${value.slice(0, 300)}…` : value;
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 3) return '[afgekapt]';
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, SENSITIVE_KEY.test(key) ? REDACTED : redact(item, depth + 1)]));
}

export interface Logger {
  debug(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, cause?: unknown, context?: Record<string, unknown>): void;
}

function write(level: LogLevel, scope: string, message: string, context?: Record<string, unknown>): void {
  const entry: LogEntry = { at: new Date().toISOString(), level, scope, message: String(redact(message)) };
  if (context) entry.context = redact(context) as Record<string, unknown>;
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) entries.shift();
  for (const listener of listeners) listener(entry);
}

export function createLogger(scope: string): Logger {
  return {
    debug: (message, context) => write('debug', scope, message, context),
    info: (message, context) => write('info', scope, message, context),
    warn: (message, context) => write('warn', scope, message, context),
    error: (message, cause, context) => write('error', scope, message, { ...(cause === undefined ? {} : { cause }), ...context })
  };
}

export const getLogEntries = (): readonly LogEntry[] => [...entries];
export const clearLog = (): void => { entries.length = 0; };
export function onLog(listener: (entry: LogEntry) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Legt onverwachte fouten en afgewezen beloftes vast; geeft een functie terug die de koppeling opheft. */
export function captureGlobalErrors(target: Pick<Window, 'addEventListener' | 'removeEventListener'>, logger: Logger = createLogger('global')): () => void {
  const onError = (event: Event) => logger.error('Onverwachte fout', (event as ErrorEvent).error ?? (event as ErrorEvent).message);
  const onRejection = (event: Event) => logger.error('Onverwerkte belofte', (event as PromiseRejectionEvent).reason);
  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onRejection);
  return () => {
    target.removeEventListener('error', onError);
    target.removeEventListener('unhandledrejection', onRejection);
  };
}
