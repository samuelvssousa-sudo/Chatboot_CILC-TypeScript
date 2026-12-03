import { loadConfig } from "../config.ts";
import type { SearchOptions, SearchResult, VectorRepository } from "../vectorRepository.ts";
import { embed } from "./embed.ts";

/** Gera o embedding da pergunta (uma única vez) e busca os chunks mais relevantes. */
export async function retrieve(
  question: string,
  repo: VectorRepository,
  options: SearchOptions = {},
): Promise<SearchResult[]> {
  const model = options.model ?? loadConfig().embeddingModel;
  const questionEmbedding = await embed(question, { model });
  return repo.search(question, questionEmbedding, { ...options, model });
}
