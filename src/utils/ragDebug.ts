import type { SearchResult } from "../vectorRepository.ts";

/** Caracteres de cada chunk exibidos no preview. */
const PREVIEW_CHARS = 150;

/** Exibe os chunks recuperados com o detalhamento do score. Não faz nenhuma chamada à API. */
export function ragDebug(results: readonly SearchResult[]): void {
  console.log("\n--------------- CHUNKS RECUPERADOS ------------------");
  if (results.length === 0) {
    console.log("(nenhum chunk acima do score mínimo)");
    return;
  }

  results.forEach((result, i) => {
    const preview =
      result.chunk.length > PREVIEW_CHARS
        ? `${result.chunk.slice(0, PREVIEW_CHARS)}...`
        : result.chunk;
    console.log(
      `[${i + 1}] ${result.source}#${result.chunkIndex} | ` +
        `score ${result.score.toFixed(3)} ` +
        `(semântico ${result.semantic.toFixed(3)}, palavras-chave ${result.keyword.toFixed(3)})`,
    );
    console.log(`    ${preview}`);
  });
}
