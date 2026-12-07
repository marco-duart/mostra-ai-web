import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type PropsWithChildren,
} from "react";
import { authStore } from "@/auth/instance";
import { maaxisAuth } from "@/auth/maaxis";
import { findOrg, producerOrgs } from "@/auth/orgs";
import { decideProducerFlow, type ProducerFlow } from "@/auth/producer-flow";
import { refreshMe, retrySession, selectOrganization, startSession } from "@/auth/session";
import { markSignedOut, wasSignedOut } from "@/auth/signed-out-flag";
import { sessionStore } from "@/auth/storage";
import { maaxisEnv } from "@/config/env";
import { queryClient } from "@/lib/queryClient";
import type { MeMembership, MeUser, PendingActivation, SessionStatus } from "@/types/maaxis";
import type { OrgProblem } from "@/lib/errors";

interface AuthContextValue {
  status: SessionStatus;
  user: MeUser | null;
  /** Empresas em que a pessoa atua no MostraAi (dono, administrador, suporte ou parceiro). */
  organizations: MeMembership[];
  /** Empresas em que a pessoa pode ativar o MostraAi. */
  pendingActivation: PendingActivation[];
  /** Empresa em uso (a do `X-Org-Id`); `null` até escolher ou cadastrar. */
  currentOrg: MeMembership | null;
  /** Problema reportado pela API sobre a empresa em uso (suspensa, app desativado...). */
  orgProblem: OrgProblem | null;
  /** O que o painel do lojista mostra agora (entrar, cadastrar, escolher empresa, assistente, painel...). */
  flow: ProducerFlow;
  /** Endereço de "Minha conta Maaxis" (vem do servidor; sem login, da configuração do site). */
  portalUrl: string | null;
  /** "Entrar": vai para a tela de entrada e volta para `returnTo`. */
  login(returnTo?: string): Promise<void>;
  /** "Criar conta grátis": a mesma tela, já na aba de cadastro. */
  signup(returnTo?: string): Promise<void>;
  logout(): Promise<void>;
  selectOrg(orgId: string | null): void;
  /** Recarrega a pessoa e as empresas. */
  refresh(): Promise<void>;
  retry(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function safe(action: () => Promise<void>): Promise<void> {
  return action().catch(() => {
    // Login não configurado ou fora do ar: quem chamou mostra o aviso pelo estado da sessão.
    authStore.setStatus("unavailable");
  });
}

async function logout(): Promise<void> {
  markSignedOut(sessionStore());
  queryClient.clear();
  try {
    // Encerra também a sessão no Maaxis e volta para o site.
    await maaxisAuth.logout();
  } catch {
    // Sem resposta do Maaxis: sai só deste navegador.
    await maaxisAuth.clearLocalSession().catch(() => undefined);
    authStore.setStatus("signedOut");
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const state = useSyncExternalStore(authStore.subscribe, authStore.get, authStore.get);

  useEffect(() => {
    // Na volta do login, quem carrega a sessão é a própria página de retorno (depois de trocar o código).
    if (window.location.pathname === "/auth/callback") return;
    void startSession();
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const admins = state.me ? producerOrgs(state.me) : [];
    return {
      status: state.status,
      user: state.me?.user ?? null,
      organizations: admins,
      pendingActivation: state.me?.pendingActivation ?? [],
      currentOrg: findOrg(state.me, state.currentOrgId),
      orgProblem: state.orgProblem,
      flow: decideProducerFlow({
        status: state.status,
        me: state.me,
        storedOrgId: state.currentOrgId,
        problem: state.orgProblem,
        justSignedOut: wasSignedOut(sessionStore()),
      }),
      portalUrl: state.me?.portalUrl ?? maaxisEnv.portalUrl(),
      login: (returnTo) => safe(() => maaxisAuth.login(returnTo)),
      signup: (returnTo) => safe(() => maaxisAuth.signup(returnTo)),
      logout,
      selectOrg: selectOrganization,
      refresh: refreshMe,
      retry: retrySession,
    };
  }, [state]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth precisa estar dentro de AuthProvider");
  return context;
}

/** As consultas do painel só rodam com a pessoa logada, uma empresa em uso e o assistente concluído. */
export function useProducerReady(): boolean {
  return useAuth().flow.step === "ready";
}
