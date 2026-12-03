import { loadConfig } from "../config.ts";
import type { VectorRepository } from "../vectorRepository.ts";
import { chunkText, type ChunkOptions } from "./chunkText.ts";
import { embedMany } from "./embed.ts";

/**
 * Divide o texto em chunks, gera os embeddings em lote e grava no repositório.
 * É idempotente: reingerir a mesma fonte substitui os chunks anteriores.
 *
 * @returns quantidade de chunks gravados.
 */
export async function ingest(
  source: string,
  text: string,
  repo: VectorRepository,
  chunkOptions: ChunkOptions = {},
): Promise<number> {
  const model = loadConfig().embeddingModel;
  const chunks = chunkText(text, chunkOptions);
  const embeddings = chunks.length > 0 ? await embedMany(chunks, { model }) : [];

  repo.replaceSource(source, chunks, embeddings, model);
  return chunks.length;
}
