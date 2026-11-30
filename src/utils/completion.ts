import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { getOpenAIClient } from "../clients/openai.ts";
import { loadConfig } from "../config.ts";
import { withRetry } from "./withRetry.ts";

export interface CompletionOptions {
  /** Sobrescreve o modelo definido em OPENAI_MODEL. */
  readonly model?: string;
  readonly temperature?: number;
  /** `json_object` obriga o modelo a devolver JSON válido (o prompt precisa citar "JSON"). */
  readonly responseFormat?: "text" | "json_object";
}

/**
 * Faz uma chamada de chat sem streaming, com retry, e devolve só o texto.
 * Centraliza aqui o que antes se repetia em cada arquivo.
 */
export async function createCompletion(
  messages: readonly ChatCompletionMessageParam[],
  options: CompletionOptions = {},
): Promise<string> {
  const { model = loadConfig().model, temperature, responseFormat = "text" } = options;

  const response = await withRetry(() =>
    getOpenAIClient().chat.completions.create({
      model,
      messages: [...messages],
      response_format: { type: responseFormat },
      ...(temperature === undefined ? {} : { temperature }),
    }),
  );

  const choice = response.choices[0];
  const content = choice?.message.content?.trim();
  if (!content) {
    throw new Error(
      `O modelo não retornou conteúdo (finish_reason: ${choice?.finish_reason ?? "desconhecido"}).`,
    );
  }
  return content;
}
