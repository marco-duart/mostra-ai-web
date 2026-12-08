import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createProductBody,
  ifMatchHeaders,
  mapCategory,
  mapProduct,
  mapUploadedImage,
  updateProductBody,
  type ApiProduct,
} from "./catalog-api.ts";

const apiProduct: ApiProduct = {
  id: "0190a000-0000-7000-8000-000000000001",
  store_id: "store-1",
  category_id: "cat-1",
  name: "Corte de cabelo",
  description: "Com lavagem",
  price: 0,
  price_mode: "QUOTE",
  unit: "h",
  details: "Detalhes",
  image_url: null,
  is_available: false,
  status: "ACTIVE",
  sold_out_until: "2026-12-20",
  track_stock: true,
  stock_quantity: "-2.000",
  sort_order: 4,
  version: 7,
  item_type: "SERVICE",
  is_schedulable: true,
  duration_minutes: 30,
};

describe("leitura do produto e da categoria", () => {
  it("mapeia os campos novos", () => {
    const p = mapProduct(apiProduct);
    assert.equal(p.priceMode, "QUOTE");
    assert.equal(p.unit, "h");
    assert.equal(p.details, "Detalhes");
    assert.equal(p.status, "ACTIVE");
    assert.equal(p.soldOutUntil, "2026-12-20");
    assert.equal(p.trackStock, true);
    assert.equal(p.stockQuantity, "-2.000");
    assert.equal(p.sortOrder, 4);
    assert.equal(p.version, 7);
    assert.equal(p.isAvailable, false);
  });

  it("servidor antigo (sem os campos novos) vale preço fixo, sem estoque", () => {
    const p = mapProduct({
      id: "1",
      store_id: "s",
      category_id: null,
      name: "x",
      description: null,
      price: 5,
      image_url: null,
      is_available: true,
      item_type: "PRODUCT",
      is_schedulable: null,
      duration_minutes: null,
    });
    assert.equal(p.priceMode, "FIXED");
    assert.equal(p.status, "ACTIVE");
    assert.equal(p.trackStock, false);
    assert.equal(p.stockQuantity, null);
  });

  it("categoria com status e versão", () => {
    const c = mapCategory({
      id: "c1",
      store_id: "s",
      name: "Doces",
      sort_order: 2,
      is_available: false,
      status: "PAUSED",
      version: 4,
    });
    assert.deepEqual(c, {
      id: "c1",
      storeId: "s",
      name: "Doces",
      sortOrder: 2,
      isAvailable: false,
      status: "PAUSED",
      version: 4,
    });
  });
});

describe("corpo da criação", () => {
  it("categoria e unidade vão na criação, e sob orçamento não leva preço", () => {
    const body = createProductBody({
      name: "Consultoria",
      priceMode: "QUOTE",
      price: 99,
      categoryId: "cat-1",
      unit: "h",
    });
    assert.deepEqual(body, {
      name: "Consultoria",
      price_mode: "QUOTE",
      category_id: "cat-1",
      unit: "h",
    });
  });

  it("estoque inicial só com controle de estoque", () => {
    assert.deepEqual(
      createProductBody({ name: "x", price: 1, trackStock: true, initialStock: 12 }),
      { name: "x", price: 1, track_stock: true, initial_stock: 12 },
    );
    assert.equal(
      "initial_stock" in createProductBody({ name: "x", price: 1, initialStock: 12 }),
      false,
    );
  });
});

describe("corpo da edição", () => {
  it("category_id e sold_out_until aceitam null; o saldo nunca vai", () => {
    const body = updateProductBody({ categoryId: null, soldOutUntil: null, isAvailable: true });
    assert.deepEqual(body, { category_id: null, sold_out_until: null, is_available: true });
    assert.equal("stock_quantity" in body, false);
  });

  it("não manda o que não mudou", () => {
    assert.deepEqual(updateProductBody({ name: "Novo" }), { name: "Novo" });
  });
});

describe("If-Match", () => {
  it("manda a versão carregada entre aspas", () => {
    assert.deepEqual(ifMatchHeaders(7), { "If-Match": '"7"' });
  });

  it("sem versão conhecida, não manda", () => {
    assert.deepEqual(ifMatchHeaders(undefined), {});
    assert.deepEqual(ifMatchHeaders(null), {});
    assert.deepEqual(ifMatchHeaders(0), {});
  });
});

describe("upload de imagem", () => {
  it("devolve a url e o id público", () => {
    assert.deepEqual(mapUploadedImage({ image_url: "https://x/y.webp", image_public_id: "p1" }), {
      imageUrl: "https://x/y.webp",
      imagePublicId: "p1",
    });
    assert.equal(mapUploadedImage({ image_url: "https://x/y.webp" }).imagePublicId, null);
  });
});
