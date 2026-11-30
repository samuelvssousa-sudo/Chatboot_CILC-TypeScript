import type { ContextWindow } from "../ContextWindow.ts";
import type { Message } from "../types.ts";
import { estimateTextTokens, estimateTokens } from "./estimateTokens.ts";
import { summarizeHistory } from "./summarizeHistory.ts";

export const MAX_TOKENS = 4096;

export interface CompressionResult {
  /** Resumo acumulado das mensagens já descartadas da janela. */
  readonly summary: string | undefined;
  readonly recentMessages: readonly Message[];
}

/**
 * Se o contexto passar de `maxTokens`, resume a metade mais antiga da janela
 * (junto com o resumo anterior) e a descarta da `ContextWindow`.
 *
 * Como as mensagens resumidas saem da janela, o resumo não é recalculado a
 * cada turno: só quando o contexto voltar a estourar o limite.
 */
export async function maybeCompress(
  window: ContextWindow,
  previousSummary?: string,
  maxTokens = MAX_TOKENS,
): Promise<CompressionResult> {
  const messages = window.getMessages();
  const totalTokens =
    estimateTokens(messages) + (previousSummary ? estimateTextTokens(previousSummary) : 0);

  if (totalTokens < maxTokens) {
    return { summary: previousSummary, recentMessages: messages };
  }

  // A parte mantida precisa começar numa mensagem do usuário.
  let half = Math.floor(messages.length / 2);
  while (half < messages.length && messages[half]?.role !== "user") half++;

  // Nada a resumir (ex.: uma única mensagem enorme): segue sem comprimir.
  if (half === 0 || half >= messages.length) {
    return { summary: previousSummary, recentMessages: messages };
  }

  const summary = await summarizeHistory(messages.slice(0, half), previousSummary);
  window.dropOldest(half);

  return { summary, recentMessages: window.getMessages() };
}
