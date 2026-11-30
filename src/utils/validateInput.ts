export interface ValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly string[];
}

export const DEFAULT_MAX_INPUT_LENGTH = 1000;

/** Minúsculas e sem acentos: "Cartão de Crédito" e "cartao de credito" se equivalem. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function validateInput(
  input: string,
  blocked: readonly string[] = [],
  maxLength = DEFAULT_MAX_INPUT_LENGTH,
): ValidationResult {
  const errors: string[] = [];
  const normalizedInput = normalize(input.trim());

  if (!normalizedInput) {
    errors.push("A entrada não pode ser vazia.");
  }

  const found = blocked.filter((word) => normalizedInput.includes(normalize(word)));
  if (found.length > 0) {
    errors.push(`A entrada contém termos bloqueados: ${found.join(", ")}.`);
  }

  if (input.length > maxLength) {
    errors.push(`A entrada excede o tamanho máximo de ${maxLength} caracteres.`);
  }

  return { isValid: errors.length === 0, errors };
}
