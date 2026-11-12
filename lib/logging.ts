/**
 * Structured logging.
 *
 * Never log secrets, magic links, access tokens, raw session tokens, or
 * unnecessary personal data (PII). Logs are safe to ship to observability
 * backends.
 */

type LogLevel = "info" | "warn" | "error";

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  service: string;
  [key: string]: unknown;
}

type LogEntryInput = Pick<LogEntry, "level" | "message" | "service"> & {
  [key: string]: unknown;
};

export function logger(entry: LogEntryInput) {
  const log: LogEntry = {
    level: entry.level as LogLevel,
    message: entry.message as string,
    service: entry.service as string,
    timestamp: new Date().toISOString(),
    ...Object.fromEntries(
      Object.entries(entry).filter(
        ([k]) => !["level", "message", "service"].includes(k)
      )
    ),
  };

  // Redact any accidentally-included secrets/PII
  const sanitized = JSON.parse(JSON.stringify(log, (key, value) => {
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.includes("token") ||
      lowerKey.includes("secret") ||
      lowerKey.includes("password") ||
      lowerKey.includes("key") ||
      lowerKey.includes("magiclink") ||
      lowerKey.includes("session")
    ) {
      return "[REDACTED]";
    }
    return value;
  }));

  const output = JSON.stringify(sanitized);

  switch (log.level) {
    case "error":
      console.error(output);
      break;
    case "warn":
      console.warn(output);
      break;
    default:
      console.log(output);
  }
}

export function info(message: string, meta?: Record<string, unknown>) {
  logger({ level: "info", message, service: "twiddl535", ...meta });
}

export function warn(message: string, meta?: Record<string, unknown>) {
  logger({ level: "warn", message, service: "twiddl535", ...meta });
}

export function error(message: string, meta?: Record<string, unknown>) {
  logger({ level: "error", message, service: "twiddl535", ...meta });
}