import { getOpenAIClient } from "../clients/openai.ts";
import { loadConfig } from "../config.ts";
import type { Message } from "../types.ts";
import { withRetry } from "./withRetry.ts";

export const DEFAULT_ASSISTANT_PROMPT =
  "Você é um assistente de IA útil e prestativo. Responda em português, de forma clara e concisa.";

export interface StreamOptions {
  readonly system?: string;
  readonly model?: string;
  /** Para onde os tokens são escritos à medida que chegam. Padrão: stdout. */
  readonly output?: NodeJS.WritableStream;
}

/**
 * Transmite a resposta do modelo token a token e devolve o texto completo.
 *
 * Só a abertura do stream passa pelo retry: depois que os primeiros tokens
 * já foram exibidos, tentar de novo duplicaria o texto na tela.
 */
export async function streamResponse(
  history: readonly Message[],
  options: StreamOptions = {},
): Promise<string> {
  const {
    system = DEFAULT_ASSISTANT_PROMPT,
    model = loadConfig().model,
    output = process.stdout,
  } = options;

  const stream = await withRetry(() =>
    getOpenAIClient().chat.completions.create({
      model,
      stream: true,
      messages: [{ role: "system", content: system }, ...history],
    }),
  );

  let fullResponse = "";
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) {
      output.write(delta);
      fullResponse += delta;
    }
  }
  output.write("\n");

  return fullResponse;
}
