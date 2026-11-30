import { APIConnectionError, APIError, AuthenticationError, RateLimitError } from "openai";

/** Converte qualquer erro numa mensagem legível para o usuário final. */
export function formatError(error: unknown): string {
  if (error instanceof AuthenticationError) {
    return "Chave da OpenAI inválida ou revogada. Verifique OPENAI_API_KEY em .env.local.";
  }
  if (error instanceof RateLimitError) {
    return "Limite de requisições ou de créditos da OpenAI atingido. Tente novamente em instantes.";
  }
  if (error instanceof APIConnectionError) {
    return `Falha de conexão com a OpenAI: ${error.message}`;
  }
  if (error instanceof APIError) {
    return `Erro da API OpenAI (status ${error.status ?? "desconhecido"}): ${error.message}`;
  }
  if (error instanceof Error) return error.message;
  return String(error);
}
