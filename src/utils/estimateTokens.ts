import type { Message } from "../types.ts";

/** Estimativa aproximada: 1 token ≈ 3 caracteres em português. */
const AVERAGE_CHARS_PER_TOKEN = 3;

export function estimateTextTokens(text: string): number {
  return Math.ceil(text.length / AVERAGE_CHARS_PER_TOKEN);
}

export function estimateTokens(messages: readonly Message[]): number {
  return messages.reduce((total, message) => total + estimateTextTokens(message.content), 0);
}
