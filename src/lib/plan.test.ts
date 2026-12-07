import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Entitlement } from "../types/maaxis.ts";
import { hasPrioritySupport, planItems, planLimitCta, planSummary } from "./plan.ts";

const free: Entitlement = {
  planKey: "gratuito",
  effectivePlan: "gratuito",
  validUntil: null,
  features: {
    "catalog.max_products": 30,
    "catalog.max_categories": 15,
    "mostra-ai.max_locations": 10,
    "mostra-ai.max_tables": 2,
    "mostra-ai.comanda": false,
    "support.priority": false,
  },
};

const premium: Entitlement = {
  planKey: "suporte-axis",
  effectivePlan: "suporte-axis",
  validUntil: "2026-12-31T23:59:59.000Z",
  features: {
    "catalog.max_products": 500,
    "catalog.max_categories": 100,
    "mostra-ai.max_locations": 20,
    "mostra-ai.max_tables": -1,
    "mostra-ai.comanda": true,
    "support.priority": true,
  },
};

describe("plano da empresa", () => {
  it("gratuito", () => {
    assert.deepEqual(planSummary(free), { name: "Gratuito", premium: false, label: "Gratuito" });
    assert.equal(planSummary(null).label, "Gratuito");
  });
  it("Suporte Axis com a data de validade", () => {
    const summary = planSummary(premium);
    assert.equal(summary.premium, true);
    assert.equal(summary.label, "Suporte Axis até 31/12/2026");
  });
  it("lista o que está liberado, com 'Sem limite' para -1", () => {
    const items = planItems(premium);
    assert.equal(items.find((i) => i.key === "mostra-ai.max_tables")?.value, "Sem limite");
    assert.equal(items.find((i) => i.key === "mostra-ai.comanda")?.value, "Liberada");
    const freeItems = planItems(free);
    assert.equal(freeItems.find((i) => i.key === "catalog.max_products")?.value, "30");
    assert.equal(freeItems.find((i) => i.key === "mostra-ai.comanda")?.enabled, false);
    assert.equal(freeItems.find((i) => i.key === "mostra-ai.comanda")?.value, "Só no Suporte Axis");
  });
  it("sem direito carregado, não inventa nada", () => {
    assert.deepEqual(planItems(null), []);
  });
});

describe("botão do aviso de limite (contrato §9)", () => {
  const info = { feature: "catalog.max_products", limit: 30, current: 30 };
  it("plano comum: 'Falar com a M.A. Axis' pelo WhatsApp, com o nome da empresa", () => {
    const cta = planLimitCta(free, info, "Bar do Zé");
    assert.equal(cta.label, "Falar com a M.A. Axis");
    assert.ok(cta.href.startsWith("https://wa.me/5562994069668?text="));
    assert.match(decodeURIComponent(cta.href), /Bar do Zé/);
  });
  it("com suporte prioritário: 'Pedir ajuda ao Suporte Axis'", () => {
    assert.equal(hasPrioritySupport(premium), true);
    assert.equal(planLimitCta(premium, info, "Bar do Zé").label, "Pedir ajuda ao Suporte Axis");
  });
});
