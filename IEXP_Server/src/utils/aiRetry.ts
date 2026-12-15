export class TransientAiError extends Error {
  statusCode?: number;
  retryAfterMs?: number | null;
  isTransient: boolean;

  constructor(
    message: string,
    options?: {
      statusCode?: number;
      retryAfterMs?: number | null;
      isTransient?: boolean;
    }
  ) {
    super(message);
    this.name = "TransientAiError";
    this.statusCode = options?.statusCode;
    this.retryAfterMs = options?.retryAfterMs ?? null;
    this.isTransient = options?.isTransient ?? true;
  }
}

export const parseRetryAfterMs = (
  headerValue: string | null | undefined,
  maxWaitMs = 10_000
): number | null => {
  if (!headerValue || !headerValue.trim()) {
    return null;
  }

  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(Math.round(seconds * 1000), maxWaitMs);
  }

  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const delta = dateMs - Date.now();
    if (delta > 0) {
      return Math.min(delta, maxWaitMs);
    }
    return 0;
  }

  return null;
};

export const isTransientStatusCode = (status?: number): boolean => {
  if (typeof status !== "number") return false;
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
};

export const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err: any) {
    if (err?.name === "AbortError" || controller.signal.aborted) {
      throw new TransientAiError(`Request timed out after ${timeoutMs}ms`, {
        isTransient: true,
      });
    }
    throw new TransientAiError(
      `Network error: ${err?.message || String(err)}`,
      { isTransient: true }
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

export const withTimeoutPromise = async <T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutLabel: string
): Promise<T> => {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timeoutId = setTimeout(() => {
          reject(
            new TransientAiError(`${timeoutLabel} timed out after ${timeoutMs}ms`, {
              isTransient: true,
            })
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const withTransientRetry = async <T>(
  operation: (attempt: number) => Promise<T>,
  options?: {
    maxRetries?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    label?: string;
  }
): Promise<T> => {
  const maxRetries = options?.maxRetries ?? 2;
  const baseDelayMs = options?.baseDelayMs ?? 1200;
  const maxDelayMs = options?.maxDelayMs ?? 10_000;
  const label = options?.label ?? "AI request";

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation(attempt);
    } catch (err: any) {
      lastError = err;

      const isTransient =
        err instanceof TransientAiError
          ? err.isTransient
          : isTransientStatusCode(err?.status ?? err?.statusCode);

      if (!isTransient || attempt >= maxRetries) {
        throw err;
      }

      const retryAfterMs =
        err instanceof TransientAiError && typeof err.retryAfterMs === "number"
          ? err.retryAfterMs
          : null;

      const expBackoff = Math.min(baseDelayMs * Math.pow(2, attempt), maxDelayMs);
      const jitter = Math.floor(Math.random() * 400);
      const waitMs = retryAfterMs !== null ? Math.min(retryAfterMs, maxDelayMs) : expBackoff + jitter;

      console.warn(
        `[${label}] Transient failure (attempt ${attempt + 1}/${maxRetries + 1}): ${
          err?.message || err
        }. Retrying in ${waitMs}ms...`
      );
      await sleep(waitMs);
    }
  }

  throw lastError;
};
