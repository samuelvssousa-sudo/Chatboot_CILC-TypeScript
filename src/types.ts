export type Role = "user" | "assistant" | "system";

export interface Message {
  readonly role: Role;
  readonly content: string;
}

/** Persistência genérica, particionada por sessão (janela de contexto). */
export interface IRepository<T> {
  save(session: string, data: T): void;
  load(session: string): T[];
}
