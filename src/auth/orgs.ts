import type { KeyValueStorage } from "./storage.ts";
import type { Me, MeMembership, PendingActivation } from "../types/maaxis.ts";

const KEY = "mostraai:currentOrgId";

export function readStoredOrgId(storage: KeyValueStorage): string | null {
  try {
    return storage.getItem(KEY);
  } catch {
    return null;
  }
}

export function writeStoredOrgId(storage: KeyValueStorage, orgId: string | null): void {
  try {
    if (orgId) storage.setItem(KEY, orgId);
    else storage.removeItem(KEY);
  } catch {
    // Navegador sem armazenamento: a escolha vale só até recarregar.
  }
}

/** Empresas em que a pessoa pode usar o painel do lojista (dono, administrador ou suporte). */
export function producerOrgs(me: Me): MeMembership[] {
  return me.organizations.filter((m) => m.appRole === "admin");
}

/**
 * Escolhe a empresa em uso: a lembrada (se a pessoa ainda atua nela), senão a única que existe.
 * Com mais de uma e nenhuma lembrada, `null`: a pessoa precisa escolher no seletor.
 */
export function chooseCurrentOrg(orgs: MeMembership[], storedId: string | null): string | null {
  if (storedId && orgs.some((m) => m.organization.id === storedId)) return storedId;
  if (orgs.length === 1) return orgs[0].organization.id;
  return null;
}

export function findOrg(me: Me | null, orgId: string | null): MeMembership | null {
  if (!me || !orgId) return null;
  return me.organizations.find((m) => m.organization.id === orgId) ?? null;
}

export function findPending(me: Me | null, orgId: string | null): PendingActivation | null {
  if (!me || !orgId) return null;
  return me.pendingActivation.find((p) => p.organization.id === orgId) ?? null;
}
