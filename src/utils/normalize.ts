/** Minúsculas e sem acentos: "Cartão de Crédito" e "cartao de credito" se equivalem. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** Quebra o texto normalizado em palavras (letras e dígitos), descartando pontuação. */
export function tokenize(text: string): string[] {
  return normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
}
