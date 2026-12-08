// Catálogo compartilhado (F3): formato da API do MostraAi (snake_case) <-> tipos do painel (camelCase).
// Sem axios nem navegador: dá para testar com `node --test`.

import type {
  CatalogStatus,
  CreateProductDto,
  PriceMode,
  ProducerCategory,
  ProducerProduct,
  ProductItemType,
  UpdateProductDto,
  UploadedProductImage,
} from "../types/producer.ts";

export type ApiCategory = {
  id: string;
  store_id: string;
  name: string;
  sort_order: number;
  is_available?: boolean;
  status?: CatalogStatus;
  version?: number | null;
};

export function mapCategory(data: ApiCategory): ProducerCategory {
  // Servidor antigo (sem `status`): `is_available` diz se a categoria está ativa.
  const status: CatalogStatus = data.status ?? (data.is_available === false ? "PAUSED" : "ACTIVE");
  return {
    id: data.id,
    storeId: data.store_id,
    name: data.name,
    sortOrder: data.sort_order,
    isAvailable: status === "ACTIVE",
    status,
    version: data.version ?? 0,
  };
}

export type ApiProduct = {
  id: string;
  store_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  price_mode?: PriceMode;
  unit?: string | null;
  details?: string | null;
  image_url: string | null;
  is_available: boolean;
  status?: CatalogStatus;
  sold_out_until?: string | null;
  track_stock?: boolean;
  stock_quantity?: string | null;
  sort_order?: number;
  version?: number | null;
  item_type: ProductItemType;
  is_schedulable: boolean | null;
  duration_minutes: number | null;
};

export function mapProduct(data: ApiProduct): ProducerProduct {
  return {
    id: data.id,
    storeId: data.store_id,
    categoryId: data.category_id,
    name: data.name,
    description: data.description,
    price: Number(data.price),
    priceMode: data.price_mode ?? "FIXED",
    unit: data.unit ?? null,
    details: data.details ?? null,
    imageUrl: data.image_url,
    isAvailable: data.is_available,
    status: data.status ?? (data.is_available ? "ACTIVE" : "PAUSED"),
    soldOutUntil: data.sold_out_until ?? null,
    trackStock: data.track_stock ?? false,
    stockQuantity: data.stock_quantity ?? null,
    sortOrder: data.sort_order ?? 0,
    version: data.version ?? 0,
    itemType: data.item_type,
    isSchedulable: data.is_schedulable,
    durationMinutes: data.duration_minutes,
  };
}

/** Corpo de `POST /producer/products`: só vai o que foi preenchido (o servidor aplica os padrões). */
export function createProductBody(dto: CreateProductDto): Record<string, unknown> {
  const quote = dto.priceMode === "QUOTE";
  return {
    name: dto.name,
    ...(dto.description ? { description: dto.description } : {}),
    ...(dto.priceMode ? { price_mode: dto.priceMode } : {}),
    // Sob orçamento não tem preço.
    ...(!quote && dto.price !== undefined ? { price: dto.price } : {}),
    ...(dto.categoryId ? { category_id: dto.categoryId } : {}),
    ...(dto.imageUrl ? { image_url: dto.imageUrl } : {}),
    ...(dto.unit ? { unit: dto.unit } : {}),
    ...(dto.details ? { details: dto.details } : {}),
    ...(dto.soldOutUntil ? { sold_out_until: dto.soldOutUntil } : {}),
    ...(dto.sortOrder !== undefined ? { sort_order: dto.sortOrder } : {}),
    ...(dto.isAvailable === false ? { is_available: false } : {}),
    ...(dto.trackStock !== undefined ? { track_stock: dto.trackStock } : {}),
    ...(dto.trackStock && dto.initialStock !== undefined
      ? { initial_stock: dto.initialStock }
      : {}),
  };
}

/**
 * Corpo de `PATCH /producer/products/:id`. `category_id: null` tira a categoria e `sold_out_until: null` limpa a
 * data. O saldo (`stock_quantity`) nunca vai: o estoque só muda por movimento.
 */
export function updateProductBody(dto: UpdateProductDto): Record<string, unknown> {
  return {
    ...(dto.name !== undefined ? { name: dto.name } : {}),
    ...(dto.description !== undefined ? { description: dto.description ?? "" } : {}),
    ...(dto.price !== undefined ? { price: dto.price } : {}),
    ...(dto.priceMode !== undefined ? { price_mode: dto.priceMode } : {}),
    ...(dto.categoryId !== undefined ? { category_id: dto.categoryId } : {}),
    ...(dto.imageUrl !== undefined ? { image_url: dto.imageUrl ?? "" } : {}),
    ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
    ...(dto.details !== undefined ? { details: dto.details } : {}),
    ...(dto.soldOutUntil !== undefined ? { sold_out_until: dto.soldOutUntil } : {}),
    ...(dto.sortOrder !== undefined ? { sort_order: dto.sortOrder } : {}),
    ...(dto.isAvailable !== undefined ? { is_available: dto.isAvailable } : {}),
    ...(dto.trackStock !== undefined ? { track_stock: dto.trackStock } : {}),
  };
}

/**
 * Cabeçalho `If-Match: "<versão>"` das edições: se o item mudou desde que a tela o leu, o servidor responde
 * `412 VERSION_CONFLICT`. Sem versão conhecida (item legado, `0`), não manda e o servidor decide.
 */
export function ifMatchHeaders(version: number | null | undefined): Record<string, string> {
  return typeof version === "number" && Number.isInteger(version) && version > 0
    ? { "If-Match": `"${version}"` }
    : {};
}

export function mapUploadedImage(data: {
  image_url: string;
  image_public_id?: string | null;
}): UploadedProductImage {
  return { imageUrl: data.image_url, imagePublicId: data.image_public_id ?? null };
}
