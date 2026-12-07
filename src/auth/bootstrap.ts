import type { Me } from "../types/maaxis.ts";
import { apiErrorCode, apiErrorStatus } from "../lib/errors.ts";

export interface SessionDeps {
  /** Há tokens guardados (renovando, se vencidos)? */
  hasSession(): Promise<boolean>;
  /** `GET /me` */
  fetchMe(): Promise<Me>;
}

export type SessionResult =
  | { status: "signedOut" }
  | { status: "signedIn"; me: Me }
  | { status: "disabled" }
  | { status: "unavailable" };

/**
 * Descobre em que pé está a sessão: sem tokens, sai direto; com tokens, pergunta ao servidor quem é a pessoa.
 * Conta desativada (`ACCOUNT_DISABLED`) e Maaxis fora do ar (`MAAXIS_UNAVAILABLE`) têm telas próprias;
 * um `UNAUTHENTICATED` que sobrou aqui é sessão perdida (a renovação já foi tentada pelo cliente HTTP).
 */
export async function resolveSession(deps: SessionDeps): Promise<SessionResult> {
  try {
    if (!(await deps.hasSession())) return { status: "signedOut" };
  } catch {
    return { status: "unavailable" };
  }
  try {
    return { status: "signedIn", me: await deps.fetchMe() };
  } catch (error) {
    const code = apiErrorCode(error);
    if (code === "ACCOUNT_DISABLED") return { status: "disabled" };
    if (code === "UNAUTHENTICATED" || (apiErrorStatus(error) === 401 && code === undefined)) {
      return { status: "signedOut" };
    }
    return { status: "unavailable" };
  }
}
