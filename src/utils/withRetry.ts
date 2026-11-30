import { setTimeout as sleep } from "node:timers/promises";
import { APIConnectionError, APIError, APIUserAbortError } from "openai";

export interface RetryInfo {
  readonly attempt: number;
  readonly delayMs: number;
  readonly error: unknown;
}

export interface RetryOptions {
  /** Número máximo de tentativas, contando a primeira. Padrão: 3. */
  readonly maxAttempts?: number;
  /** Espera base do backoff exponencial. Padrão: 1000 ms. */
  readonly baseDelayMs?: number;
  /** Teto da espera entre tentativas. Padrão: 10000 ms. */
  readonly maxDelayMs?: number;
  /** Decide se o erro merece nova tentativa. Padrão: {@link isRetryableOpenAIError}. */
  readonly shouldRetry?: (error: unknown) => boolean;
  /** Chamado antes de cada espera. Padrão: aviso no console. */
  readonly onRetry?: (info: RetryInfo) => void;
}

/** 408 timeout, 409 conflito transitório, 429 rate limit. 5xx é tratado à parte. */
const RETRYABLE_STATUS_CODES = new Set([408, 409, 429]);

export function isRetryableOpenAIError(error: unknown): boolean {
  if (error instanceof APIUserAbortError) return false;
  if (error instanceof APIConnectionError) return true; // inclui APIConnectionTimeoutError
  if (error instanceof APIError) {
    const { status } = error;
    return status !== undefined && (RETRYABLE_STATUS_CODES.has(status) || status >= 500);
  }
  return false;
}

/**
 * Executa `fn` e tenta de novo em caso de falha transitória, com backoff
 * exponencial + jitter. Respeita o header `Retry-After` quando presente.
 */
export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelayMs = 1_000,
    maxDelayMs = 10_000,
    shouldRetry = isRetryableOpenAIError,
    onRetry = logRetry,
  } = options;

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError(`maxAttempts deve ser um inteiro >= 1 (recebido: ${maxAttempts}).`);
  }

  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= maxAttempts || !shouldRetry(error)) throw error;

      const delayMs = Math.min(
        maxDelayMs,
        retryAfterMs(error) ?? exponentialBackoffMs(attempt, baseDelayMs),
      );
      onRetry({ attempt, delayMs, error });
      await sleep(delayMs);
    }
  }
}

/** "Equal jitter": metade fixa + metade aleatória, para evitar rajadas sincronizadas. */
function exponentialBackoffMs(attempt: number, baseDelayMs: number): number {
  const exponential = baseDelayMs * 2 ** (attempt - 1);
  return Math.round(exponential / 2 + Math.random() * (exponential / 2));
}

function retryAfterMs(error: unknown): number | undefined {
  if (!(error instanceof APIError)) return undefined;
  const header = error.headers?.get("retry-after");
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1_000 : undefined;
}

function logRetry({ attempt, delayMs, error }: RetryInfo): void {
  const reason = error instanceof Error ? error.message : String(error);
  console.warn(
    `[retry] Tentativa ${attempt} falhou (${reason}). Nova tentativa em ${delayMs} ms...`,
  );
}
