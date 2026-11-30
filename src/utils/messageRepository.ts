import { DatabaseSync } from "node:sqlite";
import type { IRepository, Message, Role } from "../types.ts";

const DEFAULT_DB_PATH = "pos_ia_m3.db";

/** Persiste as mensagens de cada janela de contexto (sessão) em SQLite. */
export class MessageRepository implements IRepository<Message> {
  private readonly db: DatabaseSync;

  constructor(dbPath = DEFAULT_DB_PATH) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        context_window TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_messages_context_window ON messages (context_window, id);
    `);
  }

  save(windowId: string, data: Message): void {
    this.db
      .prepare("INSERT INTO messages (context_window, role, content) VALUES (?, ?, ?)")
      .run(windowId, data.role, data.content);
  }

  /** Grava várias mensagens de forma atômica: ou todas, ou nenhuma. */
  saveMany(windowId: string, messages: readonly Message[]): void {
    this.db.exec("BEGIN");
    try {
      for (const message of messages) this.save(windowId, message);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  load(windowId: string): Message[] {
    // `id` (e não `created_at`, com resolução de 1 s) garante a ordem de inserção.
    const rows = this.db
      .prepare("SELECT role, content FROM messages WHERE context_window = ? ORDER BY id ASC")
      .all(windowId);
    return rows.map(toMessage);
  }

  close(): void {
    if (this.db.isOpen) this.db.close();
  }
}

function isRole(value: unknown): value is Role {
  return value === "user" || value === "assistant" || value === "system";
}

function toMessage(row: Record<string, unknown>): Message {
  const { role, content } = row;
  if (!isRole(role) || typeof content !== "string") {
    throw new Error(`Registro inválido na tabela messages: ${JSON.stringify(row)}`);
  }
  return { role, content };
}
