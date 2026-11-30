import type { Message } from "./types.ts";

/**
 * Histórico da conversa com janela deslizante.
 *
 * Mantém no máximo `maxHistoryLength` pares (usuário + assistente) e garante
 * que a janela sempre comece numa mensagem do usuário.
 */
export class ContextWindow {
  private history: Message[];
  private readonly maxHistoryLength: number;

  constructor(maxHistoryLength = 10, initialMessages: readonly Message[] = []) {
    if (!Number.isInteger(maxHistoryLength) || maxHistoryLength < 1) {
      throw new RangeError(
        `maxHistoryLength deve ser um inteiro >= 1 (recebido: ${maxHistoryLength}).`,
      );
    }
    this.maxHistoryLength = maxHistoryLength;
    this.history = [...initialMessages];
    this.slidingWindow();
  }

  addUserMessage(content: string): Message {
    return this.add({ role: "user", content });
  }

  addAssistantMessage(content: string): Message {
    return this.add({ role: "assistant", content });
  }

  /** Desfaz a última mensagem (ex.: pergunta cuja resposta falhou). */
  removeLastMessage(): Message | undefined {
    return this.history.pop();
  }

  /** Descarta as `count` mensagens mais antigas (ex.: depois de resumi-las). */
  dropOldest(count: number): void {
    this.history = this.history.slice(Math.max(0, count));
    this.trimLeadingAssistant();
  }

  /** Cópia somente leitura: quem chama não consegue alterar o estado interno. */
  getMessages(): readonly Message[] {
    return [...this.history];
  }

  private add(message: Message): Message {
    this.history.push(message);
    this.slidingWindow();
    return message;
  }

  private slidingWindow(): void {
    const limit = this.maxHistoryLength * 2;
    if (this.history.length > limit) {
      this.history = this.history.slice(-limit);
    }
    this.trimLeadingAssistant();
  }

  private trimLeadingAssistant(): void {
    while (this.history[0]?.role === "assistant") {
      this.history.shift();
    }
  }
}
