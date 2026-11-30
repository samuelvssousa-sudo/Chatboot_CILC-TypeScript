import type { Message } from "../types.ts";

export interface StitchParams {
  readonly summary?: string | undefined;
  readonly userProfile?: string | undefined;
  readonly recentMessages: readonly Message[];
}

/** Monta o contexto final: resumo → perfil do usuário → mensagens recentes. */
export function stitchContext({ summary, userProfile, recentMessages }: StitchParams): Message[] {
  const stitched: Message[] = [];

  if (summary) {
    stitched.push({ role: "user", content: `Resumo das conversas anteriores:\n${summary}` });
    stitched.push({ role: "assistant", content: "Entendido, vou continuar a partir daqui." });
  }

  if (userProfile) {
    stitched.push({ role: "user", content: `Perfil do usuário:\n${userProfile}` });
    stitched.push({ role: "assistant", content: "Entendido." });
  }

  return [...stitched, ...recentMessages];
}
