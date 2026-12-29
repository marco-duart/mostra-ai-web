import type { Entitlement } from "../types/maaxis.ts";
import type { PlanLimitInfo } from "./errors.ts";

/** WhatsApp da M.A. Axis (contrato §9). */
const AXIS_WHATSAPP = "5562994069668";

export const PREMIUM_PLAN_KEY = "suporte-axis";
export const COMANDA_FEATURE = "mostra-ai.comanda";

export function isPremium(entitlement: Entitlement | null | undefined): boolean {
  return entitlement?.effectivePlan === PREMIUM_PLAN_KEY;
}

/** `31/12/2026`, no fuso de Brasília (a data não muda conforme o fuso do computador). */
export function formatPlanDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export interface PlanSummary {
  name: string;
  premium: boolean;
  /** "Gratuito" ou "Suporte Axis até 31/12/2026". */
  label: string;
}

export function planSummary(entitlement: Entitlement | null | undefined): PlanSummary {
  if (!isPremium(entitlement)) return { name: "Gratuito", premium: false, label: "Gratuito" };
  const until = entitlement?.validUntil ? formatPlanDate(entitlement.validUntil) : "";
  return {
    name: "Suporte Axis",
    premium: true,
    label: until ? `Suporte Axis até ${until}` : "Suporte Axis",
  };
}

export interface PlanItem {
  key: string;
  label: string;
  /** Ex.: "30", "Sem limite", "Liberado", "Só no Suporte Axis". */
  value: string;
  /** Recurso ligado (ou com limite acima de zero). */
  enabled: boolean;
  /** Função que só o Suporte Axis tem: ganha o selo "Exclusivo". */
  exclusive: boolean;
}

const LIMITS: { key: string; label: string }[] = [
  { key: "catalog.max_products", label: "Produtos" },
  { key: "catalog.max_categories", label: "Categorias" },
  { key: "mostra-ai.max_locations", label: "Locais" },
  { key: "mostra-ai.max_tables", label: "Mesas" },
  { key: "org.max_members", label: "Pessoas na equipe" },
];

const TOGGLES: { key: string; label: string }[] = [
  { key: COMANDA_FEATURE, label: "Comanda digital" },
  { key: "catalog.stock", label: "Controle de estoque" },
  { key: "mostra-ai.payments", label: "Pix na comanda" },
  { key: "mostra-ai.appointments", label: "Agenda de serviços" },
];

/** O que o plano libera, para o card do painel. Chaves que o servidor não mandou não aparecem. */
export function planItems(entitlement: Entitlement | null | undefined): PlanItem[] {
  const features = entitlement?.features;
  if (!features) return [];
  const items: PlanItem[] = [];
  for (const { key, label } of LIMITS) {
    const value = features[key];
    if (typeof value !== "number") continue;
    items.push({
      key,
      label,
      value: value === -1 ? "Sem limite" : String(value),
      enabled: value !== 0,
      exclusive: false,
    });
  }
  for (const { key, label } of TOGGLES) {
    const value = features[key];
    if (typeof value !== "boolean") continue;
    items.push({
      key,
      label,
      value: value ? "Liberado" : "Só no Suporte Axis",
      enabled: value,
      exclusive: !value,
    });
  }
  return items;
}

/** O plano libera esta função? Sem saber o plano, deixa tentar: quem decide é o servidor. */
export function allowsFeature(
  entitlement: Entitlement | null | undefined,
  feature: string,
): boolean {
  return entitlement?.features?.[feature] !== false;
}

export interface PlanLimitCta {
  label: string;
  href: string;
}

/** Botão do aviso de limite: "Falar com a M.A. Axis" (ou "Pedir ajuda ao Suporte Axis" para quem já é pagante). */
export function planLimitCta(
  entitlement: Entitlement | null | undefined,
  info: PlanLimitInfo,
  businessName: string,
): PlanLimitCta {
  const premium = isPremium(entitlement);
  const what = info.feature ? ` (${info.feature})` : "";
  const text = premium
    ? `Olá! Sou da empresa ${businessName} e preciso de ajuda com o plano do MostraAi${what}.`
    : `Olá! Sou da empresa ${businessName} e quero conhecer o Suporte Axis para liberar mais no MostraAi${what}.`;
  return {
    label: premium ? "Pedir ajuda ao Suporte Axis" : "Falar com a M.A. Axis",
    href: `https://wa.me/${AXIS_WHATSAPP}?text=${encodeURIComponent(text)}`,
  };
}
