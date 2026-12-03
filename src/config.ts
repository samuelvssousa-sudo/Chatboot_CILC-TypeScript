const DEFAULT_MODEL = "gpt-4o-mini";
const DEFAULT_EMBEDDING_MODEL = "text-embedding-3-small";

export interface AppConfig {
  readonly openaiApiKey: string;
  readonly model: string;
  readonly embeddingModel: string;
}

let cachedConfig: AppConfig | undefined;

/**
 * Lê e valida as variáveis de ambiente uma única vez.
 * É lazy de propósito: um erro de configuração surge dentro do fluxo
 * principal (e é tratado lá), e não no momento do import.
 */
export function loadConfig(): AppConfig {
  cachedConfig ??= Object.freeze({
    openaiApiKey: requireEnv("OPENAI_API_KEY"),
    model: optionalEnv("OPENAI_MODEL") ?? DEFAULT_MODEL,
    embeddingModel: optionalEnv("OPENAI_EMBEDDING_MODEL") ?? DEFAULT_EMBEDDING_MODEL,
  });
  return cachedConfig;
}

function optionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function requireEnv(name: string): string {
  const value = optionalEnv(name);
  if (!value) {
    throw new Error(
      `Variável de ambiente ${name} não definida. ` +
        "Rode `npm run env:setup` e preencha o valor em .env.local.",
    );
  }
  return value;
}
