import { UserManager, WebStorageStateStore, type User } from "oidc-client-ts";
import { maaxisEnv } from "../config/env";
import { singleFlight } from "../lib/single-flight";
import { safeReturnTo } from "./return-to";

/**
 * Login único Maaxis (contrato de integração §2.3): Authorization Code + PKCE com o cliente público
 * `mostra-ai-web`. Os tokens ficam com o `oidc-client-ts` (localStorage); o resto do app só usa esta interface.
 */
export interface AuthService {
  /** Há sessão utilizável? Tenta renovar uma sessão vencida; se não der, limpa e devolve `false`. */
  hasSession(): Promise<boolean>;
  /** Vai para a tela de entrada do Maaxis e volta em `returnTo`. */
  login(returnTo?: string): Promise<void>;
  /** Igual a `login`, mas a tela abre na aba "Criar conta". */
  signup(returnTo?: string): Promise<void>;
  /** Rota `/auth/callback`: conclui o login e devolve o caminho para onde ir. */
  completeLogin(): Promise<string>;
  /** Encerra a sessão local e a do Maaxis. */
  logout(): Promise<void>;
  accessToken(): Promise<string | null>;
  /** Renova o acesso uma vez (chamadas simultâneas dividem a mesma renovação). `null` = a sessão acabou. */
  renewAccessToken(): Promise<string | null>;
  /** Esquece a sessão só neste navegador. */
  clearLocalSession(): Promise<void>;
  /** Avisa quando a sessão some (inclusive por outra aba). Devolve o cancelamento. */
  onSignedOut(listener: () => void): () => void;
}

let manager: UserManager | null = null;

function userManager(): UserManager {
  manager ??= new UserManager({
    authority: maaxisEnv.issuer(),
    client_id: maaxisEnv.clientId(),
    redirect_uri: `${window.location.origin}/auth/callback`,
    post_logout_redirect_uri: window.location.origin,
    response_type: "code",
    scope: "openid profile email offline_access",
    userStore: new WebStorageStateStore({ store: window.localStorage }), // continua logado ao reabrir
    automaticSilentRenew: true, // usa o refresh token antes de expirar
    loadUserInfo: false,
  });
  return manager;
}

/** Há tokens guardados neste navegador? Só olha o armazenamento, sem rede e sem criar o cliente de login. */
function hasStoredUser(): boolean {
  try {
    const prefix = "oidc.user:";
    for (let i = 0; i < window.localStorage.length; i += 1) {
      if (window.localStorage.key(i)?.startsWith(prefix)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

// Duas renovações ao mesmo tempo com o mesmo refresh token fazem o Core derrubar a sessão: uma só por vez.
const renewOnce = singleFlight(async (): Promise<string | null> => {
  try {
    return (await userManager().signinSilent())?.access_token ?? null;
  } catch {
    return null;
  }
});

// Só um redirecionamento para o login por vez (vários pedidos podem falhar juntos).
let redirecting: Promise<void> | null = null;
const redirectOnce = (go: () => Promise<void>): Promise<void> => {
  redirecting ??= go().catch((error: unknown) => {
    redirecting = null; // não conseguiu sair: deixa tentar de novo
    throw error;
  });
  return redirecting;
};

const currentPath = () => `${window.location.pathname}${window.location.search}`;

export const maaxisAuth: AuthService = {
  async hasSession() {
    // Visitante da vitrine: sem tokens guardados, nem chega a montar o cliente de login.
    if (!hasStoredUser()) return false;
    const m = userManager();
    const user = await m.getUser();
    if (!user) return false;
    if (!user.expired) return true;
    if ((await renewOnce()) !== null) return true;
    await m.removeUser();
    return false;
  },
  login(returnTo = currentPath()) {
    return redirectOnce(() =>
      userManager().signinRedirect({ state: { returnTo: safeReturnTo(returnTo) } }),
    );
  },
  signup(returnTo = currentPath()) {
    return redirectOnce(() =>
      userManager().signinRedirect({
        state: { returnTo: safeReturnTo(returnTo) },
        extraQueryParams: { screen_hint: "signup" },
      }),
    );
  },
  async completeLogin() {
    const user: User = await userManager().signinRedirectCallback();
    return safeReturnTo((user.state as { returnTo?: unknown } | undefined)?.returnTo);
  },
  async logout() {
    await userManager().signoutRedirect();
  },
  async accessToken() {
    if (!hasStoredUser()) return null;
    const user = await userManager().getUser();
    if (!user) return null;
    return user.expired ? renewOnce() : user.access_token;
  },
  renewAccessToken: renewOnce,
  async clearLocalSession() {
    if (!hasStoredUser()) return;
    await userManager().removeUser();
  },
  onSignedOut(listener) {
    const { events } = userManager();
    events.addUserUnloaded(listener);
    return () => events.removeUserUnloaded(listener);
  },
};
