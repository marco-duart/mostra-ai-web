import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { reopenOffer } from "./comanda-reopen.ts";

const none = { paidAt: null, paidVia: null, pix: null };
const pix = (status: string) => ({ status }) as never;

describe("reabrir comanda", () => {
  it("só comanda fechada", () => {
    assert.equal(reopenOffer("OPEN", none).kind, "none");
    assert.equal(reopenOffer("CLOSED", none).kind, "button");
    assert.equal(reopenOffer("CLOSED", { ...none, pix: pix("PENDING") }).kind, "button");
  });

  it("paga no Pix não reabre; devolvida sim", () => {
    const paid = { paidAt: "2026-12-28T12:00:00.000Z", paidVia: "PIX" as const, pix: pix("PAID") };
    assert.equal(reopenOffer("CLOSED", paid).kind, "paid");
    assert.equal(reopenOffer("CLOSED", { ...paid, pix: pix("REFUNDED") }).kind, "button");
  });
});
