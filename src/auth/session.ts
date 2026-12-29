import { getMe } from "@/services/me.service";
import { queryClient } from "@/lib/queryClient";
import { authStore } from "./instance";
import { resolveSession } from "./bootstrap";
import { maaxisAuth } from "./maaxis";
import { clearSignedOut } from "./signed-out-flag";
import { sessionStore } from "./storage";

let running: Promise<void> | null = null;
let watching = false;

async function run(): Promise<void> {
  const result = await resolveSession({
    hasSession: () => maaxisAuth.hasSession(),
    fetchMe: getMe,
  });
  if (result.status === "signedIn") {
    clearSignedOut(sessionStore()); // entrou de novo: o recado de "Você saiu" não vale mais
    authStore.setMe(result.me);
  } else {
    authStore.setStatus(result.status);
  }
}

/**
 * Descobre quem está logado (tokens Maaxis + `GET /me`) e guarda no `authStore`.
 * Chamadas simultâneas dividem a mesma execução (o modo estrito do React monta duas vezes).
 */
export function startSession(): Promise<void> {
  if (!watching) {
    watching = true;
    try {
      // Saiu em outra aba (ou a sessão foi encerrada): esta aba também deixa de mostrar dados da pessoa.
      maaxisAuth.onSignedOut(() => {
        if (authStore.get().status === "signedIn") authStore.setStatus("signedOut");
      });
    } catch {
      // Login não configurado neste ambiente: a vitrine continua funcionando sem ele.
    }
  }
  running ??= run()
    .catch(() => authStore.setStatus("unavailable"))
    .finally(() => {
      running = null;
    });
  return running;
}

/** Tenta de novo depois de "login indisponível". */
export function retrySession(): Promise<void> {
  authStore.setStatus("loading");
  return startSession();
}

/** Recarrega a pessoa e as empresas (depois de cadastrar o negócio, ativar o app ou concluir o assistente). */
export async function refreshMe(): Promise<void> {
  authStore.setMe(await getMe());
}

/** Depois de excluir a conta: esquece a pessoa neste navegador (o servidor já encerrou as sessões). */
export async function forgetSession(): Promise<void> {
  queryClient.clear();
  await maaxisAuth.clearLocalSession().catch(() => undefined);
  authStore.setStatus("signedOut");
}

/** Troca a empresa em uso: o que estava em cache pertence à outra. */
export function selectOrganization(orgId: string | null): void {
  authStore.selectOrg(orgId);
  queryClient.clear();
}
