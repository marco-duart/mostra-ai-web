import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inviteWhatsappHref, normalizeWhatsapp, validateInvite } from "./team.ts";

const form = (overrides: Partial<Parameters<typeof validateInvite>[0]> = {}) => ({
  email: "",
  phone: "",
  label: "Garçom",
  serviceFee: "",
  ...overrides,
});

describe("normalizeWhatsapp", () => {
  it("coloca o 55 do Brasil e tira o que não é número", () => {
    assert.equal(normalizeWhatsapp("(62) 9 9999-9999"), "5562999999999");
    assert.equal(normalizeWhatsapp("62 3333-4444"), "556233334444");
    assert.equal(normalizeWhatsapp("+55 62 99999-9999"), "5562999999999");
  });
  it("recusa número curto ou estranho", () => {
    assert.equal(normalizeWhatsapp("9999-9999"), null);
    assert.equal(normalizeWhatsapp(""), null);
  });
});

describe("convite da equipe (validateInvite)", () => {
  it("convida por e-mail", () => {
    const result = validateInvite(form({ email: " ana@email.com ", serviceFee: "10" }));
    assert.deepEqual(result, {
      ok: true,
      dto: { email: "ana@email.com", label: "Garçom", serviceFeePercent: 10 },
    });
  });
  it("convida por WhatsApp, taxa 0 vale e taxa em branco fica para depois", () => {
    assert.deepEqual(validateInvite(form({ phone: "(62) 99999-9999", serviceFee: "0" })), {
      ok: true,
      dto: { phone: "5562999999999", label: "Garçom", serviceFeePercent: 0 },
    });
    assert.deepEqual(validateInvite(form({ phone: "62999999999" })), {
      ok: true,
      dto: { phone: "5562999999999", label: "Garçom" },
    });
  });
  it("aceita taxa com vírgula", () => {
    const result = validateInvite(form({ email: "a@b.co", serviceFee: "12,5" }));
    assert.equal(result.ok && result.dto.serviceFeePercent, 12.5);
  });
  it("exige e-mail ou WhatsApp, função e valores válidos", () => {
    const error = (r: ReturnType<typeof validateInvite>) => (r.ok ? "" : r.error);
    assert.match(error(validateInvite(form())), /e-mail ou o WhatsApp/);
    assert.match(error(validateInvite(form({ email: "sem-arroba" }))), /e-mail/);
    assert.match(error(validateInvite(form({ phone: "123" }))), /WhatsApp/);
    assert.match(error(validateInvite(form({ email: "a@b.co", label: "  " }))), /função/);
    assert.match(error(validateInvite(form({ email: "a@b.co", label: "x".repeat(61) }))), /60/);
    assert.match(error(validateInvite(form({ email: "a@b.co", serviceFee: "dez" }))), /número/);
  });
});

describe("convite por WhatsApp", () => {
  it("abre wa.me com o link do convite na mensagem", () => {
    const href = inviteWhatsappHref(
      "5562999999999",
      "https://conta.exemplo.com/convite/abc",
      "Bar do Zé",
    );
    assert.ok(href.startsWith("https://wa.me/5562999999999?text="));
    const text = decodeURIComponent(href.split("?text=")[1]);
    assert.match(text, /Bar do Zé/);
    assert.match(text, /https:\/\/conta\.exemplo\.com\/convite\/abc/);
  });
});
