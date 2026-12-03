import * as crypto from "node:crypto.ts";
import { stdin as input, stdout as output } from "node:process.ts";
import * as readline from "node:readline/promises";
import { ContextWindow } from "./ContextWindow.ts";
import type { Message } from "./types.ts";
import { formatError } from "./utils/errors.ts";
import { maybeCompress } from "./utils/maybeCompress.ts";
import { MessageRepository } from "./utils/messageRepository.ts";
import { stitchContext } from "./utils/stitchContext.ts";
import { streamResponse } from "./utils/streamResponse.ts";
import { validateInput } from "./utils/validateInput.ts";

const EXIT_COMMANDS = new Set(["sair", "exit", "quit"]);
const BLOCKED_TERMS = ["senha", "pix", "cpf", "cartão de crédito"];
/** Pares (usuário + assistente) mantidos na janela de contexto. */
const MAX_HISTORY_PAIRS = 10;

async function main(): Promise<void> {
  // `npm run chat -- <id>` retoma uma sessão; sem argumento, cria uma nova.
  const windowId = process.argv[2]?.trim() || crypto.randomUUID();
  const repository = new MessageRepository();
  const rl = readline.createInterface({ input, output });

  // Ctrl+C / Ctrl+D fecham a interface e cancelam a pergunta pendente
  const closed = new AbortController();
  rl.on("SIGINT", () => rl.close());
  rl.on("close", () => closed.abort());

  try {
    const context = new ContextWindow(MAX_HISTORY_PAIRS, repository.load(windowId));
    let summary: string | undefined;

    const restored = context.getMessages().length;
    console.log(
      restored > 0
        ? `Sessão ${windowId} retomada (${restored} mensagem(ns) carregada(s)).`
        : `Nova sessão: ${windowId}`,
    );
    console.log(`Digite ${[...EXIT_COMMANDS].map((c) => `'${c}'`).join(", ")} para encerrar.\n`);

    while (!closed.signal.aborted) {
      let userInput: string;
      try {
        userInput = (await rl.question("Você: ", { signal: closed.signal })).trim();
      } catch {
        break; // interface fechada
      }
      if (!userInput) continue;
      if (EXIT_COMMANDS.has(userInput.toLowerCase())) break;

      const validation = validateInput(userInput, BLOCKED_TERMS);
      if (!validation.isValid) {
        console.log(`✖ Entrada inválida: ${validation.errors.join(" ")}\n`);
        continue;
      }

      const userMessage = context.addUserMessage(userInput);
      try {
        const compressed = await maybeCompress(context, summary);
        summary = compressed.summary;

        const reply = await streamResponse(
          stitchContext({ summary, recentMessages: compressed.recentMessages }),
        );

        // Persiste o par só depois do sucesso, de forma atômica.
        const assistantMessage: Message = { role: "assistant", content: reply };
        repository.saveMany(windowId, [userMessage, assistantMessage]);
        context.addAssistantMessage(reply);
      } catch (error) {
        // Remove a pergunta sem resposta para o histórico continuar consistente
        context.removeLastMessage();
        console.error(`\n✖ ${formatError(error)}\n`);
      }
    }
  } finally {
    rl.close();
    repository.close();
    console.log(
      `\nEncerrando o chat. Para retomar esta sessão: npm run chat -- ${windowId}\nAté logo!`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(`✖ ${formatError(error)}`);
  process.exitCode = 1;
});
