export interface ChunkOptions {
  /** Tamanho máximo de cada chunk, em caracteres. Padrão: 500. */
  readonly size?: number;
  /** Caracteres repetidos entre chunks vizinhos, para não perder contexto na fronteira. Padrão: 50. */
  readonly overlap?: number;
}

/**
 * Divide o texto em chunks de até `size` caracteres, com sobreposição de `overlap`.
 *
 * Prefere cortar em fim de frase e, na falta dele, em um espaço, desde que o
 * corte fique na segunda metade da janela. Assim, palavras não são partidas
 * ao meio, exceto quando uma única "palavra" é maior que metade do chunk.
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const { size = 500, overlap = 50 } = options;

  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError(`size deve ser um inteiro >= 1 (recebido: ${size}).`);
  }
  if (!Number.isInteger(overlap) || overlap < 0 || overlap >= size) {
    throw new RangeError(`overlap deve ser um inteiro entre 0 e size - 1 (recebido: ${overlap}).`);
  }

  const normalized = text.replace(/\s+/g, " ").trim();
  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const end = findChunkEnd(normalized, start, size);
    const chunk = normalized.slice(start, end).trim();
    if (chunk) chunks.push(chunk);

    // O último chunk já chegou ao fim do texto: outro seria redundante.
    if (end >= normalized.length) break;

    start = findNextStart(normalized, start, end, overlap);
  }

  return chunks;
}

function findChunkEnd(text: string, start: number, size: number): number {
  const hardEnd = Math.min(start + size, text.length);
  if (hardEnd === text.length) return hardEnd;

  const window = text.slice(start, hardEnd);
  const minCut = Math.max(1, Math.floor(size / 2));

  // Último fim de frase (pontuação seguida de espaço) dentro da janela.
  let sentenceCut = -1;
  for (const match of window.matchAll(/[.!?;:](?=\s)/g)) sentenceCut = match.index + 1;
  if (sentenceCut >= minCut) return start + sentenceCut;

  const spaceCut = window.lastIndexOf(" ");
  if (spaceCut >= minCut) return start + spaceCut;

  return hardEnd;
}

function findNextStart(text: string, start: number, end: number, overlap: number): number {
  let next = end - overlap;
  // Começa a sobreposição numa fronteira de palavra.
  if (next > 0 && text[next - 1] !== " ") {
    const space = text.indexOf(" ", next);
    next = space !== -1 && space < end ? space + 1 : end;
  }
  // Garante progresso mesmo em casos extremos.
  return Math.max(next, start + 1);
}
