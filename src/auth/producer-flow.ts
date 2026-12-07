import type { OrgProblem } from "../lib/errors.ts";
import type { Me, SessionStatus } from "../types/maaxis.ts";
import { chooseCurrentOrg, producerOrgs } from "./orgs.ts";

/** O que o painel do lojista mostra em cada situação. */
export type ProducerStep =
  | "wait" // ainda descobrindo
  | "login" // sem sessão: vai para a entrada Maaxis e volta para cá
  | "signed-out-page" // acabou de sair: mostra "Você saiu" em vez de pedir login de novo
  | "disabled" // conta desativada
  | "unavailable" // conta Maaxis fora do ar
  | "create-business" // sem empresa: "Cadastre o seu negócio"
  | "activate" // empresa sem o MostraAi: "Ativar o MostraAi para ..."
  | "partner-only" // só atua como parceiro: o painel é do lojista
  | "choose-org" // várias empresas e nenhuma escolhida
  | "suspended" // empresa suspensa
  | "app-inactive" // MostraAi desativado na empresa
  | "setup" // assistente "O que você vende?"
  | "ready"; // painel completo

export interface ProducerFlowInput {
  status: SessionStatus;
  me: Me | null;
  /** Empresa escolhida/lembrada neste navegador. */
  storedOrgId: string | null;
  /** Problema reportado pela API sobre a empresa em uso. */
  problem: OrgProblem | null;
  justSignedOut: boolean;
}

export interface ProducerFlow {
  step: ProducerStep;
  /** Empresa em uso quando já está decidida (`choose-org` e anteriores não têm). */
  orgId: string | null;
}

export function decideProducerFlow(input: ProducerFlowInput): ProducerFlow {
  const { status, me, storedOrgId, problem, justSignedOut } = input;
  const none = (step: ProducerStep): ProducerFlow => ({ step, orgId: null });

  switch (status) {
    case "loading":
      return none("wait");
    case "disabled":
      return none("disabled");
    case "unavailable":
      return none("unavailable");
    case "signedOut":
      return none(justSignedOut ? "signed-out-page" : "login");
    case "signedIn":
      break;
  }
  if (!me) return none("wait");

  const admins = producerOrgs(me);
  if (admins.length === 0) {
    if (me.pendingActivation.length > 0) return none("activate");
    return none(me.organizations.length > 0 ? "partner-only" : "create-business");
  }

  // A API disse que a empresa em uso não está boa (e o /me ainda não refletiu).
  const orgId = chooseCurrentOrg(admins, storedOrgId);
  if (orgId === null || problem === "org-required") return none("choose-org");

  const current = admins.find((m) => m.organization.id === orgId);
  if (!current) return none("choose-org");

  if (problem === "suspended" || current.organization.status !== "ACTIVE") {
    return { step: "suspended", orgId };
  }
  if (problem === "app-inactive") return { step: "app-inactive", orgId };
  if (problem === "not-a-member") return none("choose-org");
  if (!current.store.setupCompleted) return { step: "setup", orgId };
  return { step: "ready", orgId };
}
