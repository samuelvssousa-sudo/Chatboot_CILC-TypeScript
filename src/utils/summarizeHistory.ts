import type { Message, Role } from "../types.ts";
import { createCompletion } from "./completion.ts";

const SUMMARY_SYSTEM_PROMPT = `
Você é um assistente especializado em resumir conversas.
Analise o histórico de mensagens e forneça um resumo conciso, destacando os principais pontos.
Mantenha o resumo em linguagem acessível e clara.
Limite o resumo a um parágrafo, evitando detalhes excessivos, mas garanta consistência e completude.
Não responda às perguntas do histórico: apenas resuma a conversa.
`.trim();

const ROLE_LABELS: Record<Role, string> = {
  user: "Usuário",
  assistant: "Assistente",
  system: "Sistema",
};

/**
 * Resume um histórico de mensagens.
 *
 * O histórico vai serializado e delimitado numa única mensagem: se fosse
 * repassado como conversa, o modelo tenderia a responder à última pergunta
 * em vez de resumir.
 */
export async function summarizeHistory(
  messages: readonly Message[],
  previousSummary?: string,
): Promise<string> {
  if (messages.length === 0 && !previousSummary) return "";

  const transcript = messages
    .map(({ role, content }) => `[${ROLE_LABELS[role]}]: ${content}`)
    .join("\n\n");

  const previous = previousSummary
    ? `<resumo_anterior>\n${previousSummary}\n</resumo_anterior>\n\n`
    : "";

  return createCompletion(
    [
      { role: "system", content: SUMMARY_SYSTEM_PROMPT },
      {
        role: "user",
        content:
          `${previous}<historico>\n${transcript}\n</historico>\n\n` +
          "Produza um único resumo que incorpore o resumo anterior (se houver) e o histórico.",
      },
    ],
    { temperature: 0.2 },
  );
}
