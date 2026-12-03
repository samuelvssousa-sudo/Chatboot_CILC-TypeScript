import { getOpenAIClient } from "../clients/openai.ts";
import { loadConfig } from "../config.ts";
import { withRetry } from "./withRetry.ts";

/** Limite conservador de textos por requisição (a API aceita até 2048). */
const EMBEDDING_BATCH_SIZE = 100;

export interface EmbedOptions {
  /** Sobrescreve o modelo definido em OPENAI_EMBEDDING_MODEL. */
  readonly model?: string;
}

/** Gera o embedding de um único texto. */
export async function embed(text: string, options: EmbedOptions = {}): Promise<number[]> {
  const [embedding] = await embedMany([text], options);
  if (!embedding) {
    throw new Error("A API de embeddings não retornou nenhum vetor.");
  }
  return embedding;
}

/**
 * Gera embeddings em lote (uma requisição a cada {@link EMBEDDING_BATCH_SIZE} textos).
 * A ordem do resultado corresponde à ordem de `texts`.
 */
export async function embedMany(
  texts: readonly string[],
  options: EmbedOptions = {},
): Promise<number[][]> {
  const { model = loadConfig().embeddingModel } = options;
  const embeddings: number[][] = [];

  for (let start = 0; start < texts.length; start += EMBEDDING_BATCH_SIZE) {
    const batch = texts.slice(start, start + EMBEDDING_BATCH_SIZE);
    const response = await withRetry(() =>
      getOpenAIClient().embeddings.create({ model, input: batch }),
    );

    if (response.data.length !== batch.length) {
      throw new Error(
        `A API de embeddings retornou ${response.data.length} vetor(es) para ${batch.length} texto(s).`,
      );
    }
    // `index` garante a correspondência mesmo se a API mudar a ordem.
    const sorted = [...response.data].sort((a, b) => a.index - b.index);
    embeddings.push(...sorted.map((item) => item.embedding));
  }

  return embeddings;
}
