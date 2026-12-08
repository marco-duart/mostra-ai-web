import type { Payments } from "./payments.ts";

// Formato de `GET /api/v1/me` (mostra-ai-server, API_DOCUMENTATION §1). Só tipos: nada daqui roda no navegador.

export interface MeUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
}

export interface MeOrganization {
  id: string;
  name: string;
  whatsapp: string;
  logoUrl: string | null;
  brand: { primaryColor: string; secondaryColor: string };
  /** `ACTIVE` | `SUSPENDED` (empresa excluída nem aparece). */
  status: string;
}

export type FeatureValue = boolean | number | string;

export interface Entitlement {
  planKey: string;
  effectivePlan: string;
  /** Fim do Suporte Axis; `null` no plano gratuito. */
  validUntil: string | null;
  features: Record<string, FeatureValue>;
}

export type AppRole = "admin" | "partner";

export interface MeMembership {
  organization: MeOrganization;
  /** Papel da pessoa na empresa (`OWNER`, `ADMIN`, `MEMBER`, `SUPPORT`). */
  role: string;
  appRole: AppRole;
  /** Acesso temporário da equipe M.A. Axis: mostra a faixa "Suporte em atendimento". */
  support: boolean;
  entitlement: Entitlement | null;
  /** Recebimentos da empresa (F5). Ausente em servidor antigo. */
  payments?: Payments | null;
  store: { id: string; slug: string; setupCompleted: boolean; isActive: boolean };
}

export interface PendingActivation {
  organization: Pick<MeOrganization, "id" | "name" | "whatsapp" | "logoUrl">;
}

export interface Me {
  user: MeUser;
  organizations: MeMembership[];
  pendingActivation: PendingActivation[];
  portalUrl: string;
}

/** Situação da sessão no navegador (quem é a pessoa), antes de falar de empresa. */
export type SessionStatus = "loading" | "signedOut" | "signedIn" | "disabled" | "unavailable";
