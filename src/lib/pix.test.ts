import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CONNECT_MESSAGES,
  PAYMENTS_PLAN_LIMIT,
  PIX_POLL_INTERVAL_MS,
  PIX_POLL_MAX_MS,
  classifyPixError,
  comandaPaymentBadge,
  describePix,
  formatBrazilDateTime,
  formatCents,
  isComandaPaid,
  isOrgOwner,
  normalizeComandaPayment,
  normalizeCopyPaste,
  normalizePayments,
  normalizePix,
  normalizePixCharge,
  pixOffer,
  pixPollDelay,
  pixRequestBody,
  pixStatusLabel,
  pixValidityLabel,
  planAllowsPayments,
  qrDataUri,
  refundNotice,
  validatePayerEmail,
  type PixOfferInput,
} from "./pix.ts";
import type { ComandaPayment, Payments, PixInfo, PixStatus } from "../types/payments.ts";

/** `formatCents` usa espaço sem quebra depois do "R$": troca por espaço comum para comparar. */
const brl = (cents: number | null) => formatCents(cents).replace(/\s/g, " ");

const apiError = (status: number, data: Record<string, unknown>) => ({
  response: { status, data },
});

// PNG de 1x1 (valor sintético para teste, sem relação com cobrança real).
const PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const CODE =
  "00020126580014br.gov.bcb.pix0136teste-sintetico-123456789012345520400005303986540510.005802BR";

const none: ComandaPayment = { paidAt: null, paidVia: null, pix: null };
const pix = (status: PixStatus, extra: Partial<PixInfo> = {}): PixInfo => ({
  status,
  amountCents: 1250,
  expiresAt: "2026-12-08T18:30:00.000Z",
  paidAt: null,
  refundedCents: 0,
  ...extra,
});
const withPix = (status: PixStatus): ComandaPayment => ({ ...none, pix: pix(status) });
const enabled: Payments = { status: "ACTIVE", methods: ["PIX"], enabled: true };

describe("normalizePayments (tolerante)", () => {
  it("lê status, methods e enabled", () => {
    assert.deepEqual(
      normalizePayments({ status: "ACTIVE", methods: ["PIX", "CARD"], enabled: true }),
      {
        status: "ACTIVE",
        methods: ["PIX", "CARD"],
        enabled: true,
      },
    );
  });
  it("servidor antigo (campo ausente ou de outro tipo) vale null", () => {
    assert.equal(normalizePayments(undefined), null);
    assert.equal(normalizePayments(null), null);
    assert.equal(normalizePayments("ACTIVE"), null);
    assert.equal(normalizePayments([]), null);
  });
  it("status desconhecido vira NOT_CONFIGURED; enabled só vale com true de verdade", () => {
    assert.deepEqual(normalizePayments({ status: "NOVO", methods: [1, "PIX"], enabled: "true" }), {
      status: "NOT_CONFIGURED",
      methods: ["PIX"],
      enabled: false,
    });
    assert.deepEqual(normalizePayments({}), {
      status: "NOT_CONFIGURED",
      methods: [],
      enabled: false,
    });
  });
});

describe("normalizePix e normalizeComandaPayment", () => {
  it("lê o Pix da comanda", () => {
    assert.deepEqual(
      normalizePix({
        status: "PAID",
        amount_cents: 1250,
        expires_at: "2026-12-08T18:30:00.000Z",
        paid_at: "2026-12-08T18:10:00.000Z",
        refunded_cents: 0,
      }),
      {
        status: "PAID",
        amountCents: 1250,
        expiresAt: "2026-12-08T18:30:00.000Z",
        paidAt: "2026-12-08T18:10:00.000Z",
        refundedCents: 0,
      },
    );
  });
  it("sem Pix, status desconhecido ou formato errado vira null", () => {
    assert.equal(normalizePix(null), null);
    assert.equal(normalizePix({ status: "OUTRO", amount_cents: 1 }), null);
    assert.equal(normalizePix("PAID"), null);
  });
  it("valores inválidos não quebram: centavos viram 0 e datas ruins viram null", () => {
    const p = normalizePix({
      status: "PENDING",
      amount_cents: "12",
      expires_at: "ontem",
      paid_at: 5,
    });
    assert.deepEqual(p, {
      status: "PENDING",
      amountCents: 0,
      expiresAt: null,
      paidAt: null,
      refundedCents: 0,
    });
  });
  it("comanda de servidor antigo (sem os campos) vale 'sem pagamento'", () => {
    assert.deepEqual(normalizeComandaPayment({ id: "x", status: "CLOSED" }), none);
    assert.deepEqual(normalizeComandaPayment(undefined), none);
  });
  it("paid_via só aceita PIX", () => {
    assert.equal(normalizeComandaPayment({ paid_via: "CASH" }).paidVia, null);
    const paid = normalizeComandaPayment({
      paid_at: "2026-12-08T18:10:00.000Z",
      paid_via: "PIX",
      pix: { status: "PAID", amount_cents: 500 },
    });
    assert.equal(paid.paidVia, "PIX");
    assert.equal(paid.pix?.status, "PAID");
  });
});

describe("QR e copia-e-cola", () => {
  it("monta o data URI a partir do base64 sem prefixo", () => {
    assert.equal(qrDataUri(PNG_B64), `data:image/png;base64,${PNG_B64}`);
  });
  it("aceita o prefixo data: já pronto, sem duplicar, e ignora quebras de linha", () => {
    assert.equal(qrDataUri(`data:image/png;base64,${PNG_B64}`), `data:image/png;base64,${PNG_B64}`);
    assert.equal(
      qrDataUri(`${PNG_B64.slice(0, 40)}\n${PNG_B64.slice(40)}`),
      `data:image/png;base64,${PNG_B64}`,
    );
  });
  it("recusa o que não é PNG em base64 válido", () => {
    assert.equal(qrDataUri(undefined), null);
    assert.equal(qrDataUri(""), null);
    assert.equal(qrDataUri("curto"), null);
    assert.equal(qrDataUri(`${PNG_B64}"onerror="x`), null);
    assert.equal(qrDataUri("<svg onload=alert(1)>".padEnd(64, "A")), null);
    assert.equal(qrDataUri("data:image/svg+xml;base64," + PNG_B64), null);
    assert.equal(qrDataUri("A".repeat(64)), null); // base64 válido, mas não é PNG
    assert.equal(qrDataUri(PNG_B64.slice(0, -1)), null); // tamanho que não fecha em múltiplo de 4
    assert.equal(qrDataUri("iVBORw0KGgo" + "A".repeat(500_000)), null); // grande demais
  });
  it("copia-e-cola: texto limpo, sem controle e de tamanho razoável", () => {
    assert.equal(normalizeCopyPaste(`  ${CODE}  `), CODE);
    assert.equal(normalizeCopyPaste("curto"), null);
    assert.equal(normalizeCopyPaste(`${CODE}\n${CODE}`), null);
    assert.equal(normalizeCopyPaste("x".repeat(2_001)), null);
    assert.equal(normalizeCopyPaste(42), null);
  });
  it("resposta do POST: sem QR fica só o código; sem estado do Pix não vale", () => {
    const body = {
      reused: true,
      pix: { status: "PENDING", amount_cents: 1250 },
      copy_paste: CODE,
      qr_code_base64: "lixo",
    };
    const charge = normalizePixCharge(body);
    assert.equal(charge?.reused, true);
    assert.equal(charge?.qrDataUri, null);
    assert.equal(charge?.copyPaste, CODE);
    assert.equal(normalizePixCharge({ copy_paste: CODE }), null);
    assert.equal(normalizePixCharge(null), null);
    assert.equal(normalizePixCharge({ pix: { status: "PENDING" } })?.reused, false);
  });
});

describe("rótulos de status", () => {
  it("em português", () => {
    const expected: Record<PixStatus, string> = {
      CREATING: "Gerando",
      PENDING: "Aguardando pagamento",
      PAID: "Pago",
      CANCELED: "Cancelado",
      EXPIRED: "Vencido",
      FAILED: "Falhou",
      REFUNDED: "Devolvido",
    };
    for (const [status, label] of Object.entries(expected)) {
      assert.equal(pixStatusLabel(status as PixStatus), label);
    }
  });
  it("describePix: pago mostra 'Pagamento recebido'; devolvido avisa; pendente com código permite cancelar", () => {
    assert.equal(describePix("PAID", true).headline, "Pagamento recebido");
    assert.equal(describePix("PAID", true).showCode, false);
    assert.equal(describePix("REFUNDED", false).message, "Pix devolvido: confira a venda.");
    const pending = describePix("PENDING", true);
    assert.equal(pending.showCode, true);
    assert.equal(pending.canCancel, true);
    assert.equal(pending.autoRefresh, true);
    assert.equal(describePix("PENDING", false).showCode, false);
    assert.equal(describePix("CREATING", false).canCancel, false);
    for (const s of ["CANCELED", "EXPIRED", "FAILED"] as const) {
      assert.equal(describePix(s, true).canRegenerate, true);
      assert.equal(describePix(s, true).autoRefresh, false);
    }
  });
});

describe("moeda e validade em Brasília", () => {
  it("centavos em reais", () => {
    assert.equal(brl(1250), "R$ 12,50");
    assert.equal(brl(5), "R$ 0,05");
    assert.equal(brl(123456), "R$ 1.234,56");
    assert.equal(brl(null), "R$ 0,00");
    assert.equal(brl(Number.NaN), "R$ 0,00");
  });
  it("data e hora no fuso de Brasília, não no do computador", () => {
    assert.equal(formatBrazilDateTime("2026-12-08T18:30:00.000Z"), "08/12/2026 às 15:30");
    assert.equal(formatBrazilDateTime("2026-12-10T02:59:59.999Z"), "09/12/2026 às 23:59");
    assert.equal(formatBrazilDateTime("2026-12-08T03:00:00.000Z"), "08/12/2026 às 00:00");
    assert.equal(formatBrazilDateTime("quando"), null);
    assert.equal(formatBrazilDateTime(null), null);
  });
  it("validade: 'Válido até' ou 'Venceu em'", () => {
    const expires = "2026-12-08T18:30:00.000Z";
    assert.equal(
      pixValidityLabel(expires, Date.parse("2026-12-08T18:00:00Z")),
      "Válido até 08/12/2026 às 15:30",
    );
    assert.equal(
      pixValidityLabel(expires, Date.parse("2026-12-08T19:00:00Z")),
      "Venceu em 08/12/2026 às 15:30",
    );
    assert.equal(pixValidityLabel(null, 0), null);
  });
});

describe("selo da lista e estado da comanda", () => {
  it("paga no Pix, aguardando, devolvido e nada", () => {
    assert.deepEqual(
      comandaPaymentBadge({ paidAt: "2026-12-08T18:10:00Z", paidVia: "PIX", pix: pix("PAID") }),
      { label: "Paga no Pix", tone: "success" },
    );
    assert.deepEqual(comandaPaymentBadge(withPix("PENDING")), {
      label: "Pix aguardando",
      tone: "info",
    });
    assert.deepEqual(comandaPaymentBadge(withPix("CREATING")), {
      label: "Pix aguardando",
      tone: "info",
    });
    assert.equal(comandaPaymentBadge(none), null);
    for (const s of ["CANCELED", "EXPIRED", "FAILED"] as const) {
      assert.equal(comandaPaymentBadge(withPix(s)), null);
    }
  });
  it("devolvido ganha da 'paga' (a comanda segue com paid_at) e gera o aviso", () => {
    const refunded: ComandaPayment = {
      paidAt: "2026-12-08T18:10:00Z",
      paidVia: "PIX",
      pix: pix("REFUNDED", { refundedCents: 1250 }),
    };
    assert.deepEqual(comandaPaymentBadge(refunded), { label: "Pix devolvido", tone: "warning" });
    assert.equal(refundNotice(refunded), "Pix devolvido: confira a venda.");
    assert.equal(refundNotice(withPix("PAID")), null);
  });
  it("paga = paid_at/paid_via preenchidos (ou Pix pago)", () => {
    assert.equal(isComandaPaid(none), false);
    assert.equal(isComandaPaid({ ...none, paidAt: "2026-12-08T18:10:00Z" }), true);
    assert.equal(isComandaPaid({ ...none, paidVia: "PIX" }), true);
    assert.equal(isComandaPaid(withPix("PAID")), true);
    assert.equal(isComandaPaid(withPix("PENDING")), false);
  });
});

describe("quando oferecer 'Cobrar no Pix'", () => {
  const base: PixOfferInput = {
    comandaStatus: "CLOSED",
    payment: none,
    payments: enabled,
    planAllows: true,
    isOwner: false,
  };
  it("comanda fechada, não paga e payments.enabled: botão", () => {
    assert.deepEqual(pixOffer(base), { kind: "button", label: "Cobrar no Pix" });
  });
  it("com Pix aguardando o botão reabre ('Ver Pix')", () => {
    assert.deepEqual(pixOffer({ ...base, payment: withPix("PENDING") }), {
      kind: "button",
      label: "Ver Pix",
    });
    assert.deepEqual(pixOffer({ ...base, payment: withPix("EXPIRED") }), {
      kind: "button",
      label: "Cobrar no Pix",
    });
  });
  it("comanda aberta ou já paga: nada (mesmo com recebimento ligado)", () => {
    assert.deepEqual(pixOffer({ ...base, comandaStatus: "OPEN" }), { kind: "none" });
    assert.deepEqual(pixOffer({ ...base, payment: { ...none, paidVia: "PIX" } }), { kind: "none" });
    assert.deepEqual(pixOffer({ ...base, payment: withPix("PAID") }), { kind: "none" });
  });
  it("servidor antigo (payments null): nada, nem para o dono", () => {
    assert.deepEqual(pixOffer({ ...base, payments: null, isOwner: true }), { kind: "none" });
  });
  it("plano sem recebimentos: aviso do Suporte Axis para todos", () => {
    const off = { ...base, payments: { ...enabled, enabled: false }, planAllows: false };
    assert.deepEqual(pixOffer(off), { kind: "plan" });
    assert.deepEqual(pixOffer({ ...off, isOwner: true }), { kind: "plan" });
    assert.equal(PAYMENTS_PLAN_LIMIT.feature, "mostra-ai.payments");
  });
  it("recebimento não conectado: 'Conecte o Mercado Pago' só para o dono", () => {
    const off: PixOfferInput = {
      ...base,
      payments: { status: "NOT_CONFIGURED", methods: [], enabled: false },
    };
    assert.deepEqual(pixOffer(off), { kind: "none" });
    assert.deepEqual(pixOffer({ ...off, isOwner: true }), {
      kind: "connect",
      message: CONNECT_MESSAGES.NOT_CONFIGURED,
    });
    assert.match(CONNECT_MESSAGES.NOT_CONFIGURED, /Conecte o Mercado Pago no portal da conta/);
    assert.deepEqual(
      pixOffer({
        ...off,
        isOwner: true,
        payments: { status: "PENDING", methods: [], enabled: false },
      }),
      { kind: "connect", message: CONNECT_MESSAGES.PENDING },
    );
    assert.deepEqual(
      pixOffer({
        ...off,
        isOwner: true,
        payments: { status: "ERROR", methods: [], enabled: false },
      }),
      { kind: "connect", message: CONNECT_MESSAGES.ERROR },
    );
  });
  it("conta ativa mas sem Pix disponível: só o dono é avisado", () => {
    const off: PixOfferInput = {
      ...base,
      payments: { status: "ACTIVE", methods: [], enabled: false },
    };
    assert.deepEqual(pixOffer(off), { kind: "none" });
    assert.equal(pixOffer({ ...off, isOwner: true }).kind, "unavailable");
  });
  it("direito do plano e papel", () => {
    const ent = (features: Record<string, boolean>) => ({
      planKey: "p",
      effectivePlan: "p",
      validUntil: null,
      features,
    });
    assert.equal(planAllowsPayments(ent({ "mostra-ai.payments": true })), true);
    assert.equal(planAllowsPayments(ent({ "mostra-ai.payments": false })), false);
    assert.equal(planAllowsPayments(ent({})), null);
    assert.equal(planAllowsPayments(null), null);
    assert.equal(isOrgOwner("OWNER"), true);
    assert.equal(isOrgOwner("ADMIN"), false);
    assert.equal(isOrgOwner(undefined), false);
  });
});

describe("consulta automática (5 s por até 2 min)", () => {
  it("segue enquanto o Pix está em andamento e dentro dos 2 minutos", () => {
    assert.equal(PIX_POLL_INTERVAL_MS, 5_000);
    assert.equal(PIX_POLL_MAX_MS, 120_000);
    assert.equal(pixPollDelay("PENDING", 0), 5_000);
    assert.equal(pixPollDelay("CREATING", 119_999), 5_000);
  });
  it("para aos 2 minutos e quando o estado é final", () => {
    assert.equal(pixPollDelay("PENDING", 120_000), false);
    for (const s of ["PAID", "CANCELED", "EXPIRED", "FAILED", "REFUNDED"] as const) {
      assert.equal(pixPollDelay(s, 0), false);
    }
    assert.equal(pixPollDelay(null, 0), false);
  });
});

describe("e-mail do pagador", () => {
  it("valida e apara", () => {
    assert.deepEqual(validatePayerEmail("  ana@exemplo.com.br "), {
      ok: true,
      email: "ana@exemplo.com.br",
    });
    assert.equal(validatePayerEmail("").ok, false);
    assert.equal(validatePayerEmail("ana@").ok, false);
    assert.equal(validatePayerEmail("ana exemplo@x.com").ok, false);
    assert.equal(validatePayerEmail(`${"a".repeat(260)}@x.com`).ok, false);
  });
  it("corpo do POST: sem e-mail vai sem corpo", () => {
    assert.equal(pixRequestBody(), undefined);
    assert.deepEqual(pixRequestBody("ana@exemplo.com"), {
      payer: { name: "Cliente", email: "ana@exemplo.com" },
    });
  });
  it("corpo do POST: usa o nome informado, aparado, e cai no padrão se vier vazio", () => {
    assert.deepEqual(pixRequestBody("ana@exemplo.com", "  APRO Teste "), {
      payer: { name: "APRO Teste", email: "ana@exemplo.com" },
    });
    assert.deepEqual(pixRequestBody("ana@exemplo.com", "   "), {
      payer: { name: "Cliente", email: "ana@exemplo.com" },
    });
  });
});

describe("erros do Pix em português", () => {
  it("PLAN_LIMIT vira aviso do Suporte Axis", () => {
    const e = classifyPixError(
      apiError(403, { code: "PLAN_LIMIT", feature: "mostra-ai.payments" }),
    );
    assert.equal(e.kind, "plan-limit");
    assert.equal(e.planLimit?.feature, "mostra-ai.payments");
    assert.match(e.message, /Suporte Axis/);
  });
  it("PAYER_REQUIRED pede o e-mail", () => {
    const e = classifyPixError(
      apiError(422, { code: "PAYER_REQUIRED", errors: [{ field: "payer.email" }] }),
    );
    assert.equal(e.kind, "payer-required");
    assert.match(e.message, /e-mail/);
  });
  it("PIX_ALREADY_PAID: 'acabou de ser pago' e recarrega a comanda", () => {
    const e = classifyPixError(apiError(409, { code: "PIX_ALREADY_PAID" }));
    assert.equal(e.message, "Este Pix acabou de ser pago.");
    assert.equal(e.reload, true);
    assert.equal(e.paid, true);
  });
  it("503 vira 'tente de novo em instantes' (com ou sem código)", () => {
    for (const body of [{ code: "PAYMENTS_UNAVAILABLE" }, {}, { code: "MAAXIS_UNAVAILABLE" }]) {
      const e = classifyPixError(apiError(503, body));
      assert.equal(e.kind, "unavailable");
      assert.equal(e.message, "Não foi possível agora, tente de novo em instantes.");
      assert.equal(e.reload, false);
    }
  });
  it("tabela de códigos: nenhuma mensagem fala em termos técnicos", () => {
    const table: [number, string][] = [
      [409, "PAYMENTS_NOT_ACTIVE"],
      [409, "COMANDA_NOT_CLOSED"],
      [409, "COMANDA_ALREADY_PAID"],
      [409, "PIX_IN_PROGRESS"],
      [409, "PIX_NOT_PENDING"],
      [409, "PIX_ALREADY_PAID"],
      [422, "PAYER_REQUIRED"],
      [422, "COMANDA_NO_AMOUNT"],
      [422, "PIX_REJECTED"],
      [503, "PAYMENTS_UNAVAILABLE"],
    ];
    for (const [status, code] of table) {
      const e = classifyPixError(
        apiError(status, { code, message: "mensagem técnica do servidor" }),
      );
      assert.notEqual(e.message, "mensagem técnica do servidor", code);
      assert.doesNotMatch(e.message, /token|oidc|organiza|tenant|axis-pay|provider|webhook/i, code);
      assert.match(e.message, /[.]$/, code);
    }
  });
  it("estado desatualizado manda recarregar; erro de rede e desconhecido usam o texto geral", () => {
    assert.equal(classifyPixError(apiError(409, { code: "COMANDA_NOT_CLOSED" })).reload, true);
    assert.equal(classifyPixError(apiError(409, { code: "PIX_IN_PROGRESS" })).reload, false);
    const net = classifyPixError({ request: {} });
    assert.match(net.message, /Sem conexão/);
    assert.equal(net.kind, "other");
    assert.equal(classifyPixError(apiError(500, {})).message, "Não foi possível concluir agora.");
  });
});
