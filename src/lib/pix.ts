// Pix da comanda (F5): leitura tolerante da API, rótulos, regras de quando oferecer a cobrança, erros em português,
// validade em Brasília e ritmo da consulta automática. Sem React, axios nem navegador: testado com `node --test`.
// Nenhum dado de cobrança (código, QR) é guardado aqui nem escrito em log.

import type {
  ComandaPayment,
  Payments,
  PaymentsStatus,
  PixCharge,
  PixInfo,
  PixStatus,
} from "../types/payments.ts";
import type { Entitlement } from "../types/maaxis.ts";
import { apiErrorCode, apiErrorMessage, apiErrorStatus, parsePlanLimit } from "./errors.ts";
import type { PlanLimitInfo } from "./errors.ts";

/** Chave do plano que libera os recebimentos. */
export const PAYMENTS_FEATURE = "mostra-ai.payments";

/** Consulta o Pix a cada 5 s enquanto a folha está aberta e visível... */
export const PIX_POLL_INTERVAL_MS = 5_000;
/** ...por até 2 minutos; depois só pelo botão "Atualizar". */
export const PIX_POLL_MAX_MS = 120_000;

const BRAZIL_TIME_ZONE = "America/Sao_Paulo";

// ---- Leitura tolerante ----------------------------------------------------------------------------------------

const PAYMENTS_STATUSES: readonly PaymentsStatus[] = [
  "NOT_CONFIGURED",
  "PENDING",
  "ACTIVE",
  "ERROR",
];
const PIX_STATUSES: readonly PixStatus[] = [
  "CREATING",
  "PENDING",
  "PAID",
  "CANCELED",
  "EXPIRED",
  "FAILED",
  "REFUNDED",
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asInstant(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && !Number.isNaN(Date.parse(text)) ? text : null;
}

function asCents(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

/** `payments` da loja/empresa. Ausente ou de outro tipo (servidor antigo) = `null`: a tela não oferece nada. */
export function normalizePayments(raw: unknown): Payments | null {
  const item = asRecord(raw);
  if (!item) return null;
  const status = PAYMENTS_STATUSES.find((s) => s === item.status) ?? "NOT_CONFIGURED";
  const methods = Array.isArray(item.methods)
    ? item.methods.filter((m): m is string => typeof m === "string")
    : [];
  return { status, methods, enabled: item.enabled === true };
}

/** `pix` de uma comanda; `null` quando não há Pix ou o formato não é reconhecido. */
export function normalizePix(raw: unknown): PixInfo | null {
  const item = asRecord(raw);
  if (!item) return null;
  const status = PIX_STATUSES.find((s) => s === item.status);
  if (!status) return null;
  return {
    status,
    amountCents: asCents(item.amount_cents),
    expiresAt: asInstant(item.expires_at),
    paidAt: asInstant(item.paid_at),
    refundedCents: asCents(item.refunded_cents),
  };
}

/** `paid_at`, `paid_via` e `pix` de uma comanda (ou de `GET .../pix`). Campos ausentes valem "sem pagamento". */
export function normalizeComandaPayment(raw: unknown): ComandaPayment {
  const item = asRecord(raw);
  return {
    paidAt: asInstant(item?.paid_at),
    paidVia: item?.paid_via === "PIX" ? "PIX" : null,
    pix: normalizePix(item?.pix),
  };
}

const PNG_DATA_PREFIX = "data:image/png;base64,";
/** Todo PNG começa pelos 8 bytes de assinatura, que em base64 viram este texto. */
const PNG_BASE64_START = "iVBORw0KGgo";
const MAX_QR_BASE64 = 400_000;

/**
 * `qr_code_base64` do servidor (PNG em base64, sem o prefixo `data:`) -> `data:image/png;base64,...` para o `<img>`.
 * Só aceita base64 de verdade que comece como PNG; qualquer outra coisa vira `null` (a tela mostra só o código).
 */
export function qrDataUri(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let text = raw.trim();
  if (text.toLowerCase().startsWith(PNG_DATA_PREFIX)) text = text.slice(PNG_DATA_PREFIX.length);
  text = text.replace(/\s+/g, "");
  if (text.length < 32 || text.length > MAX_QR_BASE64 || text.length % 4 !== 0) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text)) return null;
  if (!text.startsWith(PNG_BASE64_START)) return null;
  return `${PNG_DATA_PREFIX}${text}`;
}

const MAX_COPY_PASTE = 2_000;

/** Pix copia-e-cola: texto sem caracteres de controle e de tamanho razoável; senão `null`. */
export function normalizeCopyPaste(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  // eslint-disable-next-line no-control-regex
  if (text.length < 10 || text.length > MAX_COPY_PASTE || /[\u0000-\u001f\u007f]/.test(text)) {
    return null;
  }
  return text;
}

/** Resposta do `POST .../pix`. `null` quando nem o estado do Pix veio (resposta que o app não entende). */
export function normalizePixCharge(raw: unknown): PixCharge | null {
  const item = asRecord(raw);
  if (!item) return null;
  const pix = normalizePix(item.pix);
  if (!pix) return null;
  return {
    reused: item.reused === true,
    pix,
    copyPaste: normalizeCopyPaste(item.copy_paste),
    qrDataUri: qrDataUri(item.qr_code_base64),
  };
}

// ---- Rótulos e formatação -------------------------------------------------------------------------------------

export const PIX_STATUS_LABEL: Record<PixStatus, string> = {
  CREATING: "Gerando",
  PENDING: "Aguardando pagamento",
  PAID: "Pago",
  CANCELED: "Cancelado",
  EXPIRED: "Vencido",
  FAILED: "Falhou",
  REFUNDED: "Devolvido",
};

export function pixStatusLabel(status: PixStatus): string {
  return PIX_STATUS_LABEL[status];
}

/** Centavos -> "R$ 12,50". Valor inválido vira "R$ 0,00". */
export function formatCents(cents: number | null | undefined): string {
  const value = typeof cents === "number" && Number.isFinite(cents) ? cents / 100 : 0;
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
  } catch {
    return `R$ ${value.toFixed(2).replace(".", ",")}`;
  }
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Plano B sem `Intl` com fuso: Brasília é UTC-3 o ano todo (sem horário de verão desde 2019). */
function brazilPartsFixedOffset(date: Date): string {
  const s = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return `${pad2(s.getUTCDate())}/${pad2(s.getUTCMonth() + 1)}/${s.getUTCFullYear()} às ${pad2(
    s.getUTCHours(),
  )}:${pad2(s.getUTCMinutes())}`;
}

/** Instante UTC -> "dd/mm/aaaa às HH:mm" no horário de Brasília (nunca o do aparelho). Inválido = `null`. */
export function formatBrazilDateTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: BRAZIL_TIME_ZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value;
    const [d, mo, y, h, mi] = [get("day"), get("month"), get("year"), get("hour"), get("minute")];
    if (d && mo && y && h && mi) return `${d}/${mo}/${y} às ${h}:${mi}`;
  } catch {
    // ambiente sem suporte a fuso: cai no plano B
  }
  return brazilPartsFixedOffset(date);
}

/** "Válido até 08/12/2026 às 15:30" (ou "Venceu em ..." se já passou). `null` sem validade conhecida. */
export function pixValidityLabel(
  expiresAt: string | null | undefined,
  nowMs: number,
): string | null {
  const when = formatBrazilDateTime(expiresAt);
  if (!when || !expiresAt) return null;
  return Date.parse(expiresAt) <= nowMs ? `Venceu em ${when}` : `Válido até ${when}`;
}

// ---- Estado de pagamento da comanda ---------------------------------------------------------------------------

export function isPixInProgress(status: PixStatus | null | undefined): boolean {
  return status === "CREATING" || status === "PENDING";
}

/** Comanda paga: `paid_at`/`paid_via` preenchidos (ou o Pix já consta como pago). O status OPEN/CLOSED não muda. */
export function isComandaPaid(payment: ComandaPayment): boolean {
  return payment.paidAt !== null || payment.paidVia !== null || payment.pix?.status === "PAID";
}

export type BadgeTone = "success" | "info" | "warning";

export interface PaymentBadge {
  label: string;
  tone: BadgeTone;
}

/** Selo da lista de comandas: "Paga no Pix", "Pix aguardando" ou "Pix devolvido". */
export function comandaPaymentBadge(payment: ComandaPayment): PaymentBadge | null {
  if (payment.pix?.status === "REFUNDED") return { label: "Pix devolvido", tone: "warning" };
  if (isComandaPaid(payment)) return { label: "Paga no Pix", tone: "success" };
  if (isPixInProgress(payment.pix?.status)) return { label: "Pix aguardando", tone: "info" };
  return null;
}

/** Aviso do estorno: a venda não é desfeita sozinha, quem confere é o dono. */
export function refundNotice(payment: ComandaPayment): string | null {
  return payment.pix?.status === "REFUNDED" ? "Pix devolvido: confira a venda." : null;
}

// ---- Quando oferecer "Cobrar no Pix" --------------------------------------------------------------------------

/** O plano libera os recebimentos? `null` quando o plano não diz (servidor antigo). */
export function planAllowsPayments(entitlement: Entitlement | null | undefined): boolean | null {
  const value = entitlement?.features?.[PAYMENTS_FEATURE];
  return typeof value === "boolean" ? value : null;
}

/** Só o dono (`OWNER`) conecta o Mercado Pago na conta; os demais não veem esse aviso. */
export function isOrgOwner(role: string | null | undefined): boolean {
  return role === "OWNER";
}

export const CONNECT_MESSAGES: Record<Exclude<PaymentsStatus, "ACTIVE">, string> = {
  NOT_CONFIGURED: "Conecte o Mercado Pago no portal da conta para cobrar no Pix.",
  PENDING: "A conexão do Mercado Pago ainda não terminou. Confira no portal da conta.",
  ERROR: "A conexão do Mercado Pago precisa de atenção. Confira no portal da conta.",
};

export type PixOffer =
  /** Nada a mostrar (comanda aberta ou já paga, servidor antigo, ou quem não é dono sem recebimento conectado). */
  | { kind: "none" }
  /** Botão: "Cobrar no Pix" (ou "Ver Pix" se já há um aguardando). */
  | { kind: "button"; label: string }
  /** Plano sem recebimentos: aviso "Disponível com o Suporte Axis". */
  | { kind: "plan" }
  /** Só para o dono: conectar o Mercado Pago no portal da conta. */
  | { kind: "connect"; message: string }
  /** Só para o dono: conta conectada, mas o Pix não está disponível agora. */
  | { kind: "unavailable"; message: string };

export interface PixOfferInput {
  comandaStatus: "OPEN" | "CLOSED";
  payment: ComandaPayment;
  payments: Payments | null;
  /** `planAllowsPayments(entitlement)`. */
  planAllows: boolean | null;
  isOwner: boolean;
}

export function pixOffer(input: PixOfferInput): PixOffer {
  const { comandaStatus, payment, payments, planAllows, isOwner } = input;
  if (comandaStatus !== "CLOSED" || isComandaPaid(payment)) return { kind: "none" };
  if (!payments) return { kind: "none" };
  if (payments.enabled) {
    return {
      kind: "button",
      label: isPixInProgress(payment.pix?.status) ? "Ver Pix" : "Cobrar no Pix",
    };
  }
  if (planAllows === false) return { kind: "plan" };
  if (!isOwner) return { kind: "none" };
  if (payments.status !== "ACTIVE") {
    return { kind: "connect", message: CONNECT_MESSAGES[payments.status] };
  }
  return {
    kind: "unavailable",
    message: "Cobrar no Pix não está disponível para a sua conta agora.",
  };
}

/** Aviso do plano para mostrar no `PlanLimitNotice` quando o recurso está travado. */
export const PAYMENTS_PLAN_LIMIT: PlanLimitInfo = {
  feature: PAYMENTS_FEATURE,
  limit: null,
  current: null,
};

// ---- O que a folha do Pix mostra em cada estado ---------------------------------------------------------------

export type PixTone = "info" | "success" | "warning" | "danger" | "muted";

export interface PixView {
  statusLabel: string;
  tone: PixTone;
  /** Título de destaque (só no pago). */
  headline: string | null;
  message: string | null;
  /** Mostra QR e código (só enquanto dá para pagar e há código nesta tela). */
  showCode: boolean;
  canCancel: boolean;
  /** Atualizar sozinho enquanto a folha está aberta. */
  autoRefresh: boolean;
  /** "Gerar novo Pix" (cancelado, vencido ou falhou). */
  canRegenerate: boolean;
}

export function describePix(status: PixStatus, hasCode: boolean): PixView {
  const base = {
    statusLabel: pixStatusLabel(status),
    headline: null,
    message: null,
    showCode: false,
    canCancel: false,
    autoRefresh: false,
    canRegenerate: false,
  };
  switch (status) {
    case "CREATING":
      return { ...base, tone: "info", autoRefresh: true, message: "Gerando o Pix..." };
    case "PENDING":
      return { ...base, tone: "info", showCode: hasCode, canCancel: true, autoRefresh: true };
    case "PAID":
      return { ...base, tone: "success", headline: "Pagamento recebido" };
    case "CANCELED":
      return {
        ...base,
        tone: "muted",
        canRegenerate: true,
        message: "Este Pix foi cancelado. Gere um novo para cobrar.",
      };
    case "EXPIRED":
      return {
        ...base,
        tone: "warning",
        canRegenerate: true,
        message: "Este Pix venceu. Gere um novo para cobrar.",
      };
    case "FAILED":
      return {
        ...base,
        tone: "danger",
        canRegenerate: true,
        message: "Não foi possível concluir este Pix. Gere um novo para cobrar.",
      };
    case "REFUNDED":
      return { ...base, tone: "warning", message: "Pix devolvido: confira a venda." };
  }
}

/** Próxima consulta automática em ms, ou `false` quando para (Pix não está em andamento ou passou de 2 minutos). */
export function pixPollDelay(
  status: PixStatus | null | undefined,
  elapsedMs: number,
): number | false {
  if (!isPixInProgress(status)) return false;
  return elapsedMs < PIX_POLL_MAX_MS ? PIX_POLL_INTERVAL_MS : false;
}

// ---- Pagador --------------------------------------------------------------------------------------------------

/** Nome enviado quando o comerciante não informa o do pagador. O app não guarda dados do pagador. */
export const PAYER_DEFAULT_NAME = "Cliente";

export type PayerResult = { ok: true; email: string } | { ok: false; error: string };

export function validatePayerEmail(raw: string): PayerResult {
  const email = raw.trim();
  if (!email) return { ok: false, error: "Informe o e-mail de quem vai pagar." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { ok: false, error: "Esse e-mail não parece certo. Confira e tente de novo." };
  }
  return { ok: true, email };
}

/** Corpo do `POST .../pix`: sem e-mail, sem corpo (o servidor decide se pede). */
export function pixRequestBody(
  email?: string,
  name?: string,
): { payer: { name: string; email: string } } | undefined {
  if (!email) return undefined;
  return { payer: { name: name?.trim() || PAYER_DEFAULT_NAME, email } };
}

// ---- Erros ----------------------------------------------------------------------------------------------------

export const UNAVAILABLE_MESSAGE = "Não foi possível agora, tente de novo em instantes.";

/** Código do servidor -> frase para o comerciante. */
export const PIX_ERROR_MESSAGES: Record<string, string> = {
  PAYMENTS_NOT_ACTIVE:
    "Os recebimentos desta loja ainda não estão ativos. Conecte o Mercado Pago no portal da conta.",
  COMANDA_NOT_CLOSED: "Feche a comanda antes de cobrar no Pix.",
  COMANDA_ALREADY_PAID: "Esta comanda já foi paga.",
  PIX_IN_PROGRESS:
    "Já existe um Pix sendo gerado para esta comanda. Aguarde um instante e tente de novo.",
  PIX_NOT_PENDING: "Não há Pix aguardando pagamento para cancelar.",
  PIX_ALREADY_PAID: "Este Pix acabou de ser pago.",
  PAYER_REQUIRED: "Informe o e-mail de quem vai pagar para gerar o Pix.",
  COMANDA_NO_AMOUNT: "Esta comanda não tem valor para cobrar.",
  PIX_REJECTED: "O Pix foi recusado. Confira o e-mail de quem vai pagar e tente de novo.",
  PAYMENTS_UNAVAILABLE: UNAVAILABLE_MESSAGE,
};

export type PixErrorKind =
  /** `403 PLAN_LIMIT`: mostrar o `PlanLimitNotice`. */
  | "plan-limit"
  /** `422 PAYER_REQUIRED`: pedir o e-mail e repetir. */
  | "payer-required"
  /** Axis fora do ar (`503`): tentar de novo mais tarde. */
  | "unavailable"
  | "other";

export interface PixError {
  kind: PixErrorKind;
  message: string;
  code: string | null;
  planLimit: PlanLimitInfo | null;
  /** O que a tela sabia mudou (já pago, comanda não fechada...): recarregar a comanda. */
  reload: boolean;
  /** Já foi pago: a folha mostra o resultado em vez de seguir cobrando. */
  paid: boolean;
}

const RELOAD_CODES = new Set([
  "PIX_ALREADY_PAID",
  "COMANDA_ALREADY_PAID",
  "COMANDA_NOT_CLOSED",
  "PIX_NOT_PENDING",
  "PAYMENTS_NOT_ACTIVE",
]);

/** Entende o erro das rotas do Pix e devolve o que a tela deve fazer e dizer. Nunca lê dados de cobrança. */
export function classifyPixError(error: unknown): PixError {
  const status = apiErrorStatus(error);
  const code = apiErrorCode(error) ?? null;
  const planLimit = parsePlanLimit(error);
  const base = { code, planLimit: null, reload: false, paid: false };
  if (planLimit) {
    return { ...base, kind: "plan-limit", message: apiErrorMessage(error), planLimit };
  }
  const reload = code !== null && RELOAD_CODES.has(code);
  const paid = code === "PIX_ALREADY_PAID" || code === "COMANDA_ALREADY_PAID";
  if (code === "PAYER_REQUIRED") {
    return { ...base, kind: "payer-required", message: PIX_ERROR_MESSAGES.PAYER_REQUIRED };
  }
  if (status === 503 || code === "PAYMENTS_UNAVAILABLE" || code === "MAAXIS_UNAVAILABLE") {
    return { ...base, kind: "unavailable", message: UNAVAILABLE_MESSAGE };
  }
  if (code && PIX_ERROR_MESSAGES[code]) {
    return { ...base, kind: "other", message: PIX_ERROR_MESSAGES[code], reload, paid };
  }
  return { ...base, kind: "other", message: apiErrorMessage(error), reload, paid };
}
