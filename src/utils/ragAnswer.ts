import type { RagExample } from "../types.ts";
import type { SearchOptions, SearchResult, VectorRepository } from "../vectorRepository.ts";
import { buildRagPrompt, RAG_FALLBACK_ANSWER } from "./buildRagPrompt.ts";
import { createCompletion } from "./completion.ts";
import { retrieve } from "./retrieve.ts";

export interface RagAnswerOptions extends SearchOptions {
  readonly examples?: readonly RagExample[];
  /** Sobrescreve o modelo de chat definido em OPENAI_MODEL. */
  readonly chatModel?: string;
}

export interface RagAnswer {
  readonly answer: string;
  /** Fontes distintas dos chunks enviados ao modelo, na ordem de relevância. */
  readonly sources: readonly string[];
  /** Chunks recuperados, com os scores (úteis para depuração). */
  readonly results: readonly SearchResult[];
}

/** Pipeline RAG completo: recupera os chunks → monta o prompt → gera a resposta. */
export async function ragAnswer(
  question: string,
  repo: VectorRepository,
  options: RagAnswerOptions = {},
): Promise<RagAnswer> {
  const { examples, chatModel, ...searchOptions } = options;

  // 1. Recupera os chunks mais relevantes (um único embedding da pergunta).
  const results = await retrieve(question, repo, searchOptions);

  // 2. Sem contexto, não há o que perguntar ao modelo: evita custo e alucinação.
  if (results.length === 0) {
    return { answer: RAG_FALLBACK_ANSWER, sources: [], results };
  }

  // 3. Monta o prompt e chama o modelo de forma determinística.
  const { system, user } = buildRagPrompt(question, results, examples);
  const answer = await createCompletion(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    { temperature: 0, ...(chatModel ? { model: chatModel } : {}) },
  );

  return { answer, sources: [...new Set(results.map((result) => result.source))], results };
}
