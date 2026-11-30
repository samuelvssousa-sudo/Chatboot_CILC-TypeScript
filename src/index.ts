import * as crypto from "node:crypto";
import { ContextWindow } from "./ContextWindow.ts";
import {
  buildContractAnalysisPrompt,
  parseContractAnalysis,
  type ContractAnalysis,
  type ContractAnalysisInput,
} from "./prompts/contractAnalysis.ts";
import { PERSONAS, type PersonaId } from "./prompts/personas.ts";
import type { Message } from "./types.ts";
import { createCompletion } from "./utils/completion.ts";
import { formatError } from "./utils/errors.ts";
import { generateWithCritique } from "./utils/generateWithCritique.ts";
import { MessageRepository } from "./utils/messageRepository.ts";
import { summarizeHistory } from "./utils/summarizeHistory.ts";

const SAMPLE_CONTRACT = `
Cláusula 3.1: O CONTRATADO se obriga a prestar os serviços de desenvolvimento de software conforme as especificações técnicas e funcionais acordadas entre as partes, utilizando as melhores práticas de engenharia de software e garantindo a qualidade do produto final.
Cláusula 3.2: O CONTRATADO deverá fornecer documentação completa do software desenvolvido, incluindo manuais de usuário, guias de instalação e manutenção, bem como quaisquer atualizações ou melhorias futuras.
`;

const FOLLOW_UP_QUESTIONS = [
  "Qual a cláusula mais importante?",
  "Qual a cláusula mais complexa?",
  "Quantas cláusulas meu contrato possui?",
  "Qual foi a minha primeira pergunta?",
] as const;

interface Session {
  readonly windowId: string;
  readonly context: ContextWindow;
  readonly repository: MessageRepository;
}

/**
 * Registra a pergunta, obtém a resposta e só então persiste o par.
 * Se algo falhar, a pergunta é removida da janela para manter o histórico consistente.
 */
async function exchange(
  session: Session,
  question: string,
  answer: () => Promise<string>,
): Promise<string> {
  const userMessage = session.context.addUserMessage(question);
  try {
    const content = await answer();
    const assistantMessage: Message = { role: "assistant", content };
    session.repository.saveMany(session.windowId, [userMessage, assistantMessage]);
    session.context.addAssistantMessage(content);
    return content;
  } catch (error) {
    session.context.removeLastMessage();
    throw error;
  }
}

/** Análise estruturada (JSON) com autocrítica. */
async function analyzeContract(
  session: Session,
  persona: PersonaId,
  input: ContractAnalysisInput,
): Promise<ContractAnalysis> {
  let analysis: ContractAnalysis | undefined;

  await exchange(session, buildContractAnalysisPrompt(input), async () => {
    const result = await generateWithCritique(PERSONAS[persona], session.context, {
      responseFormat: "json_object",
    });

    console.info(
      result.approved
        ? "✔ Rascunho aprovado pelo revisor na primeira tentativa."
        : `↻ Resposta revisada após crítica:\n${result.critique}\n`,
    );

    // Valida antes de registrar: uma resposta fora do formato não entra no histórico.
    analysis = parseContractAnalysis(result.content);
    return result.content;
  });

  if (!analysis) throw new Error("A análise do contrato não foi concluída.");
  return analysis;
}

/** Pergunta de acompanhamento em texto livre, usando todo o histórico da sessão. */
async function askQuestion(
  session: Session,
  persona: PersonaId,
  question: string,
): Promise<string> {
  return exchange(session, question, () =>
    createCompletion([
      { role: "system", content: PERSONAS[persona] },
      ...session.context.getMessages(),
    ]),
  );
}

function printAnalysis(persona: PersonaId, { risks }: ContractAnalysis): void {
  console.log(`\n[${persona}] ${risks.length} risco(s) identificado(s):\n`);
  for (const { clause, risk, severity, explanation } of risks) {
    console.log(`• ${clause} (severidade ${severity.toUpperCase()})`);
    console.log(`  Risco: ${risk}`);
    console.log(`  Explicação: ${explanation}\n`);
  }
}

async function main(): Promise<void> {
  // `npm start -- <id>` continua uma sessão existente; sem argumento, cria uma nova.
  const windowId = process.argv[2]?.trim() || crypto.randomUUID();
  const repository = new MessageRepository();

  try {
    const session: Session = {
      windowId,
      repository,
      context: new ContextWindow(10, repository.load(windowId)),
    };
    const persona: PersonaId = "juridicoTI";

    const analysis = await analyzeContract(session, persona, {
      contractText: SAMPLE_CONTRACT,
      clientType: "microempresa",
    });
    printAnalysis(persona, analysis);

    for (const question of FOLLOW_UP_QUESTIONS) {
      console.log(`Você: ${question}`);
      console.log(`Assistente: ${await askQuestion(session, persona, question)}\n`);
    }

    console.log("------------------ RESUMO DA CONVERSA ------------------");
    console.log(await summarizeHistory(session.context.getMessages()));
    console.log(`\nIdentificador da sessão: ${windowId}`);
  } finally {
    repository.close();
  }
}

main().catch((error: unknown) => {
  console.error(`✖ ${formatError(error)}`);
  process.exitCode = 1;
});
