import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Entitlement } from "../types/maaxis.ts";
import type { ProducerCategory, ProducerProduct } from "../types/producer.ts";
import { apiErrorMessage, planLimitText } from "./errors.ts";
import {
  ARCHIVE_TEXT,
  availabilityAction,
  brazilToday,
  buildCreateDto,
  buildUpdateDto,
  canTrackStock,
  classifyCatalogError,
  draftFromProduct,
  emptyProductDraft,
  formatDay,
  formatQuantity,
  isSoldOutNow,
  parseMoney,
  parseQuantity,
  priceLabel,
  productBadges,
  validateCategoryName,
  validateProductDraft,
  type ProductDraft,
} from "./catalog.ts";

const apiError = (status: number, data: Record<string, unknown>) => ({
  response: { status, data },
});

const entitlement = (features: Entitlement["features"]): Entitlement => ({
  planKey: "gratuito",
  effectivePlan: "gratuito",
  validUntil: null,
  features,
});

const product = (patch: Partial<ProducerProduct> = {}): ProducerProduct => ({
  id: "0190a000-0000-7000-8000-000000000001",
  storeId: "store-1",
  categoryId: null,
  name: "Pastel de Carne",
  description: "Massa crocante",
  price: 10.5,
  priceMode: "FIXED",
  unit: null,
  details: null,
  imageUrl: null,
  isAvailable: true,
  status: "ACTIVE",
  soldOutUntil: null,
  trackStock: false,
  stockQuantity: null,
  sortOrder: 0,
  version: 3,
  itemType: "PRODUCT",
  isSchedulable: null,
  durationMinutes: null,
  ...patch,
});

const category = (patch: Partial<ProducerCategory> = {}): ProducerCategory => ({
  id: "0190a000-0000-7000-8000-0000000000c1",
  storeId: "store-1",
  name: "Salgados",
  sortOrder: 0,
  isAvailable: true,
  status: "ACTIVE",
  version: 1,
  ...patch,
});

const draft = (patch: Partial<ProductDraft> = {}): ProductDraft => ({
  ...emptyProductDraft,
  name: "Pastel",
  price: "10,50",
  ...patch,
});

describe("dinheiro e quantidade", () => {
  it("lê preço com vírgula, ponto e milhar", () => {
    assert.equal(parseMoney("12,90"), 12.9);
    assert.equal(parseMoney("12.90"), 12.9);
    assert.equal(parseMoney("1.234,56"), 1234.56);
    assert.equal(parseMoney("R$ 8"), 8);
  });

  it("recusa vazio, negativo e mais de duas casas", () => {
    assert.equal(parseMoney(""), null);
    assert.equal(parseMoney("-3"), null);
    assert.equal(parseMoney("1,999"), null);
    assert.equal(parseMoney("abc"), null);
  });

  it("estoque aceita até 3 casas e nunca negativo", () => {
    assert.equal(parseQuantity("48"), 48);
    assert.equal(parseQuantity("2,5"), 2.5);
    assert.equal(parseQuantity("0,0001"), null);
    assert.equal(parseQuantity("-1"), null);
  });

  it("mostra o saldo como a pessoa lê, inclusive negativo", () => {
    assert.equal(formatQuantity("7.000"), "7");
    assert.equal(formatQuantity("-2.500"), "-2,5");
    assert.equal(formatQuantity(null), null);
  });
});

describe("preço por tipo", () => {
  const fmt = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;

  it("sob orçamento não mostra preço", () => {
    assert.equal(priceLabel("QUOTE", 0, "un", fmt), "Sob orçamento");
  });

  it("a partir de, com e sem unidade", () => {
    assert.equal(priceLabel("FROM", 50, null, fmt), "a partir de R$ 50,00");
    assert.equal(priceLabel("FROM", 50, "h", fmt), "a partir de R$ 50,00 / h");
  });

  it("fixo e servidor antigo (sem price_mode)", () => {
    assert.equal(priceLabel("FIXED", 10.5, "kg", fmt), "R$ 10,50 / kg");
    assert.equal(priceLabel(undefined, 10.5, undefined, fmt), "R$ 10,50");
  });
});

describe("formulário de produto", () => {
  it("sob orçamento dispensa o preço e a criação não o envia", () => {
    const d = draft({ priceMode: "QUOTE", price: "" });
    assert.equal(validateProductDraft(d, { stockAllowed: true }), null);
    const dto = buildCreateDto(d);
    assert.equal(dto.priceMode, "QUOTE");
    assert.equal("price" in dto, false);
  });

  it("preço fixo e a partir de exigem preço maior que zero", () => {
    assert.match(
      validateProductDraft(draft({ price: "" }), { stockAllowed: true }) ?? "",
      /preço/i,
    );
    assert.match(
      validateProductDraft(draft({ priceMode: "FROM", price: "0" }), { stockAllowed: true }) ?? "",
      /preço/i,
    );
    assert.equal(validateProductDraft(draft({ priceMode: "FROM" }), { stockAllowed: true }), null);
  });

  it("respeita os limites de tamanho", () => {
    assert.match(
      validateProductDraft(draft({ name: "a".repeat(121) }), { stockAllowed: true }) ?? "",
      /120/,
    );
    assert.match(
      validateProductDraft(draft({ description: "a".repeat(501) }), { stockAllowed: true }) ?? "",
      /500/,
    );
    assert.match(
      validateProductDraft(draft({ unit: "a".repeat(11) }), { stockAllowed: true }) ?? "",
      /10/,
    );
  });

  it("estoque bloqueado pelo plano não deixa ligar o controle", () => {
    const d = draft({ trackStock: true, initialStock: "5" });
    assert.match(validateProductDraft(d, { stockAllowed: false }) ?? "", /Suporte Axis/);
    assert.equal(validateProductDraft(d, { stockAllowed: true }), null);
  });

  it("produto que já controla estoque continua salvável mesmo se o plano mudou", () => {
    const original = product({ trackStock: true, stockQuantity: "3.000" });
    const d = draftFromProduct(original);
    assert.equal(validateProductDraft(d, { stockAllowed: false, original }), null);
  });

  it("estoque inicial inválido é recusado", () => {
    const d = draft({ trackStock: true, initialStock: "muito" });
    assert.match(validateProductDraft(d, { stockAllowed: true }) ?? "", /Estoque inicial/);
  });

  it("criação leva categoria, unidade, detalhes, esgotado até e estoque inicial", () => {
    const dto = buildCreateDto(
      draft({
        categoryId: "cat-1",
        unit: " kg ",
        details: "Feito na hora",
        soldOutUntil: "2026-12-31",
        trackStock: true,
        initialStock: "48",
      }),
    );
    assert.deepEqual(dto, {
      name: "Pastel",
      priceMode: "FIXED",
      price: 10.5,
      details: "Feito na hora",
      unit: "kg",
      categoryId: "cat-1",
      soldOutUntil: "2026-12-31",
      trackStock: true,
      initialStock: 48,
    });
  });

  it("estoque inicial sem controle de estoque não vai", () => {
    const dto = buildCreateDto(draft({ trackStock: false, initialStock: "9" }));
    assert.equal("initialStock" in dto, false);
    assert.equal("trackStock" in dto, false);
  });

  it("produto novo pausado nasce com isAvailable false", () => {
    assert.equal(buildCreateDto(draft({ paused: true })).isAvailable, false);
    assert.equal("isAvailable" in buildCreateDto(draft()), false);
  });
});

describe("edição manda só o que mudou", () => {
  it("sem mudança, nada vai", () => {
    const p = product({ unit: "un", details: "x", categoryId: "cat-1" });
    assert.deepEqual(buildUpdateDto(draftFromProduct(p), p), {});
  });

  it("trocar a categoria, tirar a categoria e mudar o preço", () => {
    const p = product({ categoryId: "cat-1" });
    assert.deepEqual(buildUpdateDto({ ...draftFromProduct(p), categoryId: "cat-2" }, p), {
      categoryId: "cat-2",
    });
    assert.deepEqual(buildUpdateDto({ ...draftFromProduct(p), categoryId: "" }, p), {
      categoryId: null,
    });
    assert.deepEqual(buildUpdateDto({ ...draftFromProduct(p), price: "12,00" }, p), {
      price: 12,
    });
  });

  it("virar sob orçamento manda só o tipo (sem preço)", () => {
    const p = product();
    assert.deepEqual(buildUpdateDto({ ...draftFromProduct(p), priceMode: "QUOTE" }, p), {
      priceMode: "QUOTE",
    });
  });

  it("sair de sob orçamento manda o tipo e o preço", () => {
    const p = product({ priceMode: "QUOTE", price: 0 });
    const d = { ...draftFromProduct(p), priceMode: "FIXED" as const, price: "30" };
    assert.deepEqual(buildUpdateDto(d, p), { priceMode: "FIXED", price: 30 });
  });

  it("produto esgotado por data não vira pausado só por salvar", () => {
    const p = product({ isAvailable: false, soldOutUntil: "2999-01-01" });
    const dto = buildUpdateDto({ ...draftFromProduct(p), name: "Pastel grande" }, p);
    assert.deepEqual(dto, { name: "Pastel grande" });
  });

  it("limpar o esgotado até manda null; reativar um pausado manda isAvailable", () => {
    const p = product({ soldOutUntil: "2999-01-01" });
    assert.deepEqual(buildUpdateDto({ ...draftFromProduct(p), soldOutUntil: "" }, p), {
      soldOutUntil: null,
    });
    const paused = product({ status: "PAUSED", isAvailable: false });
    assert.deepEqual(buildUpdateDto({ ...draftFromProduct(paused), paused: false }, paused), {
      isAvailable: true,
    });
  });

  it("nunca manda o saldo e só liga o controle de estoque por trackStock", () => {
    const p = product({ trackStock: true, stockQuantity: "-2.000" });
    const dto = buildUpdateDto({ ...draftFromProduct(p), trackStock: false }, p);
    assert.deepEqual(dto, { trackStock: false });
    assert.equal("stockQuantity" in dto, false);
  });

  it("unidade apagada não é enviada (o servidor não aceita vazio)", () => {
    const p = product({ unit: "kg" });
    assert.deepEqual(buildUpdateDto({ ...draftFromProduct(p), unit: "" }, p), {});
  });
});

describe("plano e estoque", () => {
  it("só `false` bloqueia; chave ausente deixa tentar", () => {
    assert.equal(canTrackStock(entitlement({ "catalog.stock": false })), false);
    assert.equal(canTrackStock(entitlement({ "catalog.stock": true })), true);
    assert.equal(canTrackStock(entitlement({})), true);
    assert.equal(canTrackStock(null), true);
  });

  it("o aviso do plano fala do controle de estoque", () => {
    assert.equal(
      planLimitText({ feature: "catalog.stock", limit: null, current: null }),
      "O controle de estoque está disponível só no Suporte Axis.",
    );
  });
});

describe("etiquetas da lista", () => {
  const today = "2026-12-08";

  it("saldo negativo aparece em destaque", () => {
    const badges = productBadges(
      product({ trackStock: true, stockQuantity: "-3.000" }),
      null,
      today,
    );
    assert.deepEqual(badges, [{ key: "stock", label: "Estoque negativo: -3", tone: "danger" }]);
  });

  it("estoque zero, positivo e sem controle", () => {
    assert.equal(
      productBadges(product({ trackStock: true, stockQuantity: "0.000" }), null, today)[0].label,
      "Sem estoque",
    );
    assert.equal(
      productBadges(product({ trackStock: true, stockQuantity: "7.000" }), null, today)[0].label,
      "Estoque: 7",
    );
    assert.equal(productBadges(product(), null, today)[0].label, "Disponível");
  });

  it("esgotado até vale no dia e some depois", () => {
    const sold = product({ isAvailable: false, soldOutUntil: "2026-12-20" });
    assert.equal(productBadges(sold, null, today)[0].label, "Esgotado até 20/12/2026");
    assert.equal(isSoldOutNow("2026-12-08", today), true);
    assert.equal(isSoldOutNow("2026-12-07", today), false);
    assert.equal(productBadges(product({ soldOutUntil: "2026-12-07" }), null, today)[0].key, "ok");
  });

  it("pausado e categoria pausada", () => {
    const badges = productBadges(
      product({ status: "PAUSED", isAvailable: false }),
      category({ status: "PAUSED", isAvailable: false }),
      today,
    );
    assert.deepEqual(
      badges.map((b) => b.key),
      ["paused", "category-paused"],
    );
  });

  it("botão de disponibilidade conforme o estado", () => {
    assert.equal(availabilityAction(product({ status: "PAUSED" }), today).label, "Ativar");
    assert.equal(
      availabilityAction(product({ soldOutUntil: "2026-12-20" }), today).label,
      "Voltar a vender",
    );
    assert.deepEqual(availabilityAction(product(), today), {
      label: "Pausar",
      makeAvailable: false,
    });
  });

  it("datas no fuso de Brasília", () => {
    assert.equal(brazilToday(new Date("2026-12-08T01:30:00Z")), "2026-12-07");
    assert.equal(brazilToday(new Date("2026-12-08T12:00:00Z")), "2026-12-08");
    assert.equal(formatDay("2026-12-31"), "31/12/2026");
  });
});

describe("arquivar e categorias", () => {
  it("textos de arquivar (não de excluir)", () => {
    assert.equal(ARCHIVE_TEXT.product.button, "Arquivar");
    assert.equal(ARCHIVE_TEXT.product.success, "Produto arquivado.");
    assert.match(ARCHIVE_TEXT.product.confirm, /^Arquivar este produto\?/);
    assert.equal(ARCHIVE_TEXT.category.success, "Categoria arquivada.");
    assert.match(ARCHIVE_TEXT.category.confirm, /ficam sem categoria/);
  });

  it("nome da categoria: mínimo 2 e máximo 60", () => {
    assert.match(validateCategoryName("a") ?? "", /curto/);
    assert.equal(validateCategoryName("a".repeat(60)), null);
    assert.match(validateCategoryName("a".repeat(61)) ?? "", /60/);
  });
});

describe("erros de gravação no catálogo", () => {
  it("412 VERSION_CONFLICT pede para recarregar", () => {
    const e = classifyCatalogError(apiError(412, { code: "VERSION_CONFLICT" }));
    assert.equal(e.kind, "version-conflict");
    assert.equal(e.message, "Este item foi alterado em outro lugar. Recarregamos os dados.");
  });

  it("409 CATALOG_NOT_MIGRATED", () => {
    const e = classifyCatalogError(apiError(409, { code: "CATALOG_NOT_MIGRATED" }));
    assert.equal(e.kind, "not-migrated");
    assert.equal(
      e.message,
      "Seu catálogo está sendo atualizado. Tente novamente em alguns minutos.",
    );
  });

  it("503 MAAXIS_UNAVAILABLE", () => {
    const e = classifyCatalogError(apiError(503, { code: "MAAXIS_UNAVAILABLE" }));
    assert.equal(e.kind, "unavailable");
    assert.equal(e.message, "Não foi possível salvar agora, tente de novo em instantes.");
  });

  it("403 PLAN_LIMIT de estoque devolve os dados para o aviso", () => {
    const e = classifyCatalogError(
      apiError(403, { code: "PLAN_LIMIT", feature: "catalog.stock", limit: 0, current: 0 }),
    );
    assert.equal(e.kind, "plan-limit");
    assert.deepEqual(e.planLimit, { feature: "catalog.stock", limit: 0, current: 0 });
  });

  it("422 VALIDATION_ERROR mostra a primeira mensagem do campo", () => {
    const e = classifyCatalogError(
      apiError(422, {
        code: "VALIDATION_ERROR",
        errors: [{ path: "name", message: "Nome já existe." }],
      }),
    );
    assert.equal(e.kind, "validation");
    assert.equal(e.message, "Nome já existe.");
    assert.match(
      classifyCatalogError(apiError(422, { code: "VALIDATION_ERROR" })).message,
      /Confira os campos/,
    );
  });

  it("outros erros seguem a mensagem comum, e as mensagens globais conhecem os novos códigos", () => {
    assert.equal(classifyCatalogError(apiError(423, { code: "ORG_SUSPENDED" })).kind, "other");
    assert.equal(
      apiErrorMessage(apiError(412, { code: "VERSION_CONFLICT" })),
      "Este item foi alterado em outro lugar. Recarregamos os dados.",
    );
  });
});
