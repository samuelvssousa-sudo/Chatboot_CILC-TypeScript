import OpenAI from "openai";
import { loadConfig } from "../config.ts";

const REQUEST_TIMEOUT_MS = 60_000;

let client: OpenAI | undefined;

/**
 * Cliente singleton da OpenAI.
 *
 * `maxRetries: 0` porque as novas tentativas são responsabilidade de
 * `withRetry`. Manter as duas camadas ativas multiplicaria as tentativas
 * (3 × 3 = 9 chamadas por falha).
 */
export function getOpenAIClient(): OpenAI {
  client ??= new OpenAI({
    apiKey: loadConfig().openaiApiKey,
    maxRetries: 0,
    timeout: REQUEST_TIMEOUT_MS,
  });
  return client;
}
