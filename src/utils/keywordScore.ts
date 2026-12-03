import { tokenize } from "./normalize.ts";

/** Palavras muito frequentes em português, que não ajudam a diferenciar documentos. */
const STOPWORDS = new Set([
  "qual", "quais", "quem", "como", "onde", "quando", "porque", "para", "pela", "pelo",
  "pelas", "pelos", "com", "sem", "sobre", "entre", "uma", "umas", "uns", "das", "dos",
  "nas", "nos", "que", "por", "mais", "menos", "muito", "esse", "essa", "este", "esta",
  "isso", "isto", "aquele", "aquela", "seu", "sua", "seus", "suas", "meu", "minha",
  "ser", "sao", "foi", "tem", "ter", "existe", "existem", "voce", "ele", "ela",
]);

/**
 * Fração dos termos relevantes da pergunta que aparecem no chunk, em [0, 1].
 *
 * Ignora acentos, pontuação e stopwords, e compara palavras inteiras
 * ("ato" não casa com "contrato").
 */
export function keywordScore(query: string, chunk: string, minTermLength = 3): number {
  const terms = new Set(
    tokenize(query).filter((term) => term.length >= minTermLength && !STOPWORDS.has(term)),
  );
  if (terms.size === 0) return 0;

  const chunkTokens = new Set(tokenize(chunk));
  let hits = 0;
  for (const term of terms) if (chunkTokens.has(term)) hits++;

  return hits / terms.size;
}
