import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { ContextWindow } from "../ContextWindow.ts";
import { createCompletion, type CompletionOptions } from "./completion.ts";

const APPROVAL_TOKEN = "APROVADO";

const CRITIC_SYSTEM_PROMPT = `
Você é um revisor técnico rigoroso. Avalie se a RESPOSTA atende completamente à PERGUNTA,
considerando correção, completude, clareza e aderência ao formato solicitado.

- Se a resposta estiver adequada, responda exatamente com a palavra ${APPROVAL_TOKEN} e nada mais.
- Caso contrário, liste de forma objetiva os problemas encontrados e as correções necessárias.
`.trim();

export interface CritiqueResult {
  /** Resposta final: o rascunho, se aprovado, ou a versão revisada. */
  readonly content: string;
  readonly critique: string;
  readonly approved: boolean;
}

/**
 * Padrão "reflection" em três passos:
 *   1. gera um rascunho a partir da conversa;
 *   2. um revisor avalia o rascunho *junto com a pergunta original*;
 *   3. se não aprovado, o modelo reescreve a resposta com base na crítica.
 *
 * Não altera `conv`: quem chama decide se e quando registrar a resposta.
 */
export async function generateWithCritique(
  system: string,
  conv: ContextWindow,
  options: CompletionOptions = {},
): Promise<CritiqueResult> {
  const messages = conv.getMessages();
  const question = messages.findLast((message) => message.role === "user")?.content;
  if (!question) {
    throw new Error("generateWithCritique: a conversa não tem nenhuma mensagem do usuário.");
  }

  const conversation: ChatCompletionMessageParam[] = [
    { role: "system", content: system },
    ...messages,
  ];

  // Passo 1: rascunho
  const draft = await createCompletion(conversation, options);

  // Passo 2: crítica (sempre em texto livre e determinística). O revisor precisa ver o rascunho.
  const critique = await createCompletion(
    [
      { role: "system", content: CRITIC_SYSTEM_PROMPT },
      {
        role: "user",
        content: `<pergunta>\n${question}\n</pergunta>\n\n<resposta>\n${draft}\n</resposta>`,
      },
    ],
    { ...options, responseFormat: "text", temperature: 0 },
  );

  if (isApproved(critique)) {
    return { content: draft, critique, approved: true };
  }

  // Passo 3: revisão, mantendo o rascunho no contexto para o modelo corrigir em vez de recomeçar
  const revised = await createCompletion(
    [
      ...conversation,
      { role: "assistant", content: draft },
      {
        role: "user",
        content:
          `Um revisor apontou os seguintes problemas na sua resposta:\n\n${critique}\n\n` +
          "Reescreva a resposta completa corrigindo todos os pontos e mantendo o formato solicitado.",
      },
    ],
    options,
  );

  return { content: revised, critique, approved: false };
}

/** Tolera variações triviais como "Aprovado." ou "APROVADO!". */
function isApproved(critique: string): boolean {
  return (
    critique
      .trim()
      .replace(/[.!"'\s]+$/u, "")
      .toUpperCase() === APPROVAL_TOKEN
  );
}
