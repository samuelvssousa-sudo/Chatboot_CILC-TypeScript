/**
 * Similaridade cosseno entre dois vetores, em [-1, 1].
 * Devolve 0 se algum vetor tiver norma zero (em vez de NaN).
 */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) {
    throw new RangeError(
      `Vetores com dimensões diferentes (${a.length} e ${b.length}). ` +
        "Eles foram gerados pelo mesmo modelo de embedding?",
    );
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const ai = a[i] ?? 0;
    const bi = b[i] ?? 0;
    dot += ai * bi;
    normA += ai * ai;
    normB += bi * bi;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
