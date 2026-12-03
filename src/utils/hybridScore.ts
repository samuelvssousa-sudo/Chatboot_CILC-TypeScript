/**
 * Combina o score semântico (embeddings) e o lexical (palavras-chave).
 * `alpha` = 1 → só semântico; `alpha` = 0 → só palavras-chave.
 */
export function hybridScore(semantic: number, keyword: number, alpha = 0.7): number {
  if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) {
    throw new RangeError(`alpha deve estar entre 0 e 1 (recebido: ${alpha}).`);
  }
  return alpha * semantic + (1 - alpha) * keyword;
}
