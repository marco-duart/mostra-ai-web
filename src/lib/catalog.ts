// Catálogo compartilhado (F3): regras do formulário de produto, etiquetas da lista e mensagens de erro.
// Sem React nem axios: dá para testar com `node --test`.

import { apiErrorCode, apiErrorMessage, apiErrorStatus, parsePlanLimit } from "./errors.ts";
import type { PlanLimitInfo } from "./errors.ts";
import type { Entitlement } from "../types/maaxis.ts";
import type {
  CreateProductDto,
  PriceMode,
  ProducerCategory,
  ProducerProduct,
  UpdateProductDto,
} from "../types/producer.ts";

// ---- Limites do catálogo da conta -------------------------------------------------------------------------

export const CATEGORY_NAME_MAX = 60;
export const PRODUCT_NAME_MAX = 120;
export const PRODUCT_DESCRIPTION_MAX = 500;
export const PRODUCT_DETAILS_MAX = 5000;
export const PRODUCT_UNIT_MAX = 10;

export const PRICE_MODE_OPTIONS: { value: PriceMode; label: string }[] = [
  { value: "FIXED", label: "Preço fixo" },
  { value: "FROM", label: "A partir de" },
  { value: "QUOTE", label: "Sob orçamento" },
];

// ---- Plano -------------------------------------------------------------------------------------------------

/** Chave do plano que libera o controle de estoque. */
export const STOCK_FEATURE = "catalog.stock";

/**
 * O plano libera o controle de estoque? Só `false`/`0` bloqueia: se o servidor não mandou a chave (ou ainda não
 * sabemos o plano), a tela deixa tentar e o servidor responde `403 PLAN_LIMIT` com `feature: "catalog.stock"`.
 */
export function canTrackStock(entitlement: Entitlement | null | undefined): boolean {
  const value = entitlement?.features?.[STOCK_FEATURE];
  if (value === undefined) return true;
  return value === true || (typeof value === "number" && value !== 0);
}

// ---- Dinheiro e quantidade --------------------------------------------------------------------------------

/** "12,90", "12.90" e "1.234,56" viram número; vazio, negativo ou com mais de 2 casas viram `null`. */
export function parseMoney(text: string): number | null {
  const raw = text.trim().replace(/^R\$\s*/i, "");
  if (!raw) return null;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Number(normalized);
}

/** Quantidade em estoque: até 3 casas decimais, nunca negativa (o saldo negativo vem das vendas, não da tela). */
export function parseQuantity(text: string): number | null {
  const raw = text.trim();
  if (!raw) return null;
  const normalized = raw.replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) return null;
  return Number(normalized);
}

/** "7.000" -> "7"; "-2.500" -> "-2,5" (como a pessoa lê). `null` se não for número. */
export function formatQuantity(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(n);
}

export function isNegativeStock(value: string | null | undefined): boolean {
  return value !== null && value !== undefined && Number(value) < 0;
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Como o preço aparece para quem lê: "Sob orçamento", "a partir de R$ 10,00" ou "R$ 10,00", com a unidade
 * ("R$ 10,00 / kg"). Servidor antigo (sem `price_mode`) vale preço fixo.
 */
export function priceLabel(
  mode: PriceMode | null | undefined,
  price: number,
  unit?: string | null,
  format: (value: number) => string = (v) => BRL.format(v),
): string {
  if (mode === "QUOTE") return "Sob orçamento";
  const money = format(price);
  const withUnit = unit && unit.trim() ? `${money} / ${unit.trim()}` : money;
  return mode === "FROM" ? `a partir de ${withUnit}` : withUnit;
}

// ---- Datas -------------------------------------------------------------------------------------------------

/** Hoje (`AAAA-MM-DD`) no fuso de Brasília, o mesmo que o servidor usa para o "esgotado até". */
export function brazilToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** `2026-12-31` -> `31/12/2026`. */
export function formatDay(day: string): string {
  if (!DAY.test(day)) return day;
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}

/** O produto está "esgotado até" uma data que ainda vale (hoje conta como esgotado)? */
export function isSoldOutNow(soldOutUntil: string | null | undefined, today: string): boolean {
  if (!soldOutUntil || !DAY.test(soldOutUntil)) return false;
  return soldOutUntil >= today;
}

// ---- Rascunho do formulário de produto -------------------------------------------------------------------

export interface ProductDraft {
  /** Só na edição. */
  id?: string;
  /** Versão carregada com o produto: vai no `If-Match` ao salvar. */
  version?: number;
  name: string;
  description: string;
  details: string;
  unit: string;
  priceMode: PriceMode;
  price: string;
  categoryId: string;
  imageUrl: string | null;
  /** Pausado pelo dono (diferente de "esgotado até", que é por data). */
  paused: boolean;
  /** `AAAA-MM-DD` ou vazio. */
  soldOutUntil: string;
  trackStock: boolean;
  /** Só na criação. */
  initialStock: string;
}

export const emptyProductDraft: ProductDraft = {
  name: "",
  description: "",
  details: "",
  unit: "",
  priceMode: "FIXED",
  price: "",
  categoryId: "",
  imageUrl: null,
  paused: false,
  soldOutUntil: "",
  trackStock: false,
  initialStock: "",
};

export function draftFromProduct(product: ProducerProduct): ProductDraft {
  return {
    id: product.id,
    version: product.version,
    name: product.name,
    description: product.description ?? "",
    details: product.details ?? "",
    unit: product.unit ?? "",
    priceMode: product.priceMode,
    price: product.priceMode === "QUOTE" ? "" : String(product.price).replace(".", ","),
    categoryId: product.categoryId ?? "",
    imageUrl: product.imageUrl,
    paused: product.status === "PAUSED",
    soldOutUntil: product.soldOutUntil ?? "",
    trackStock: product.trackStock,
    initialStock: "",
  };
}

/** Primeira mensagem de erro do formulário, ou `null` se pode salvar. */
export function validateProductDraft(
  draft: ProductDraft,
  options: { stockAllowed: boolean; original?: ProducerProduct | null },
): string | null {
  const name = draft.name.trim();
  if (name.length < 2) return "Informe o nome do produto (pelo menos 2 letras).";
  if (name.length > PRODUCT_NAME_MAX) {
    return `O nome pode ter até ${PRODUCT_NAME_MAX} caracteres.`;
  }
  if (draft.description.trim().length > PRODUCT_DESCRIPTION_MAX) {
    return `A descrição curta pode ter até ${PRODUCT_DESCRIPTION_MAX} caracteres.`;
  }
  if (draft.details.trim().length > PRODUCT_DETAILS_MAX) {
    return `Os detalhes podem ter até ${PRODUCT_DETAILS_MAX} caracteres.`;
  }
  if (draft.unit.trim().length > PRODUCT_UNIT_MAX) {
    return `A unidade pode ter até ${PRODUCT_UNIT_MAX} caracteres.`;
  }
  if (draft.priceMode !== "QUOTE") {
    const price = parseMoney(draft.price);
    if (price === null || price <= 0) return "Informe um preço válido, maior que zero.";
  }
  if (draft.soldOutUntil && !DAY.test(draft.soldOutUntil))
    return 'Data de "esgotado até" inválida.';

  const turningOn = draft.trackStock && !(options.original?.trackStock ?? false);
  if (turningOn && !options.stockAllowed) {
    return "O controle de estoque está disponível com o Suporte Axis.";
  }
  if (turningOn && !draft.id && draft.initialStock.trim()) {
    if (parseQuantity(draft.initialStock) === null) {
      return "Estoque inicial inválido. Use um número, com até 3 casas depois da vírgula.";
    }
  }
  return null;
}

/** Corpo da criação: só o que foi preenchido. Estoque inicial só vale com controle de estoque ligado. */
export function buildCreateDto(draft: ProductDraft): CreateProductDto {
  const quote = draft.priceMode === "QUOTE";
  const initial = draft.trackStock ? parseQuantity(draft.initialStock) : null;
  return {
    name: draft.name.trim(),
    priceMode: draft.priceMode,
    ...(quote ? {} : { price: parseMoney(draft.price) ?? 0 }),
    ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
    ...(draft.details.trim() ? { details: draft.details.trim() } : {}),
    ...(draft.unit.trim() ? { unit: draft.unit.trim() } : {}),
    ...(draft.categoryId ? { categoryId: draft.categoryId } : {}),
    ...(draft.imageUrl ? { imageUrl: draft.imageUrl } : {}),
    ...(draft.soldOutUntil ? { soldOutUntil: draft.soldOutUntil } : {}),
    ...(draft.paused ? { isAvailable: false } : {}),
    ...(draft.trackStock ? { trackStock: true } : {}),
    ...(draft.trackStock && initial !== null ? { initialStock: initial } : {}),
  };
}

/**
 * Corpo da edição: só o que mudou em relação ao produto carregado. Assim a pessoa nunca desfaz sem querer o que
 * outra pessoa mudou em campos que ela nem tocou, e um produto "esgotado até" não vira pausado só por salvar.
 */
export function buildUpdateDto(draft: ProductDraft, original: ProducerProduct): UpdateProductDto {
  const dto: UpdateProductDto = {};
  const name = draft.name.trim();
  if (name !== original.name) dto.name = name;

  const description = draft.description.trim();
  if (description !== (original.description ?? "")) dto.description = description;
  const details = draft.details.trim();
  if (details !== (original.details ?? "")) dto.details = details;
  // O servidor não aceita unidade vazia: só envia quando há texto.
  const unit = draft.unit.trim();
  if (unit && unit !== (original.unit ?? "")) dto.unit = unit;

  const priceChanged = draft.priceMode !== "QUOTE" && parseMoney(draft.price) !== original.price;
  if (draft.priceMode !== original.priceMode) dto.priceMode = draft.priceMode;
  if (draft.priceMode !== "QUOTE" && (priceChanged || original.priceMode === "QUOTE")) {
    dto.price = parseMoney(draft.price) ?? 0;
  }

  if (draft.categoryId !== (original.categoryId ?? "")) dto.categoryId = draft.categoryId || null;
  if (draft.imageUrl !== original.imageUrl && draft.imageUrl) dto.imageUrl = draft.imageUrl;

  const wasPaused = original.status === "PAUSED";
  if (draft.paused !== wasPaused) dto.isAvailable = !draft.paused;

  const soldOut = draft.soldOutUntil || null;
  if (soldOut !== original.soldOutUntil && !(dto.isAvailable === true && soldOut === null)) {
    dto.soldOutUntil = soldOut;
  }

  if (draft.trackStock !== original.trackStock) dto.trackStock = draft.trackStock;
  return dto;
}

// ---- Etiquetas da lista ------------------------------------------------------------------------------------

export type BadgeTone = "ok" | "warn" | "danger" | "muted";

export interface Badge {
  key: string;
  label: string;
  tone: BadgeTone;
}

/**
 * Etiquetas de um produto na lista: pausado, esgotado até, categoria pausada e saldo de estoque (negativo em
 * destaque). `today` vem de `brazilToday()` (parâmetro para testar).
 */
export function productBadges(
  product: ProducerProduct,
  category: ProducerCategory | null | undefined,
  today: string,
): Badge[] {
  const badges: Badge[] = [];
  if (product.status === "PAUSED") {
    badges.push({ key: "paused", label: "Pausado", tone: "muted" });
  }
  if (isSoldOutNow(product.soldOutUntil, today)) {
    badges.push({
      key: "sold-out",
      label: `Esgotado até ${formatDay(product.soldOutUntil as string)}`,
      tone: "warn",
    });
  }
  if (category && category.status === "PAUSED") {
    badges.push({
      key: "category-paused",
      label: "Categoria pausada: não aparece no cardápio",
      tone: "warn",
    });
  }
  if (product.trackStock) {
    const qty = formatQuantity(product.stockQuantity);
    if (isNegativeStock(product.stockQuantity)) {
      badges.push({ key: "stock", label: `Estoque negativo: ${qty}`, tone: "danger" });
    } else if (qty !== null && Number(product.stockQuantity) === 0) {
      badges.push({ key: "stock", label: "Sem estoque", tone: "danger" });
    } else {
      badges.push({
        key: "stock",
        label: qty === null ? "Estoque controlado" : `Estoque: ${qty}`,
        tone: "ok",
      });
    }
  }
  if (badges.length === 0) badges.push({ key: "ok", label: "Disponível", tone: "ok" });
  return badges;
}

/** Botões da lista conforme o estado: pausado -> "Ativar"; esgotado por data -> "Voltar a vender"; senão "Pausar". */
export function availabilityAction(
  product: ProducerProduct,
  today: string,
): { label: string; makeAvailable: boolean } {
  if (product.status === "PAUSED") return { label: "Ativar", makeAvailable: true };
  if (isSoldOutNow(product.soldOutUntil, today)) {
    return { label: "Voltar a vender", makeAvailable: true };
  }
  return { label: "Pausar", makeAvailable: false };
}

// ---- Arquivar -----------------------------------------------------------------------------------------------

export const ARCHIVE_TEXT = {
  product: {
    confirm:
      "Arquivar este produto? Ele some do cardápio e da lista, mas as comandas e agendamentos antigos continuam guardados.",
    success: "Produto arquivado.",
    button: "Arquivar",
  },
  category: {
    confirm:
      "Arquivar esta categoria? Ela some do cardápio e os produtos dela ficam sem categoria.",
    success: "Categoria arquivada.",
    button: "Arquivar",
  },
} as const;

// ---- Erros de escrita no catálogo -------------------------------------------------------------------------

export type CatalogErrorKind =
  | "version-conflict" // 412: o item mudou em outro lugar -> recarregar
  | "not-migrated" // 409 CATALOG_NOT_MIGRATED
  | "unavailable" // 503 MAAXIS_UNAVAILABLE
  | "plan-limit" // 403 PLAN_LIMIT (a tela mostra o PlanLimitNotice)
  | "validation" // 422 VALIDATION_ERROR
  | "other";

export interface CatalogError {
  kind: CatalogErrorKind;
  message: string;
  planLimit: PlanLimitInfo | null;
}

export const VERSION_CONFLICT_MESSAGE =
  "Este item foi alterado em outro lugar. Recarregamos os dados.";
export const NOT_MIGRATED_MESSAGE =
  "Seu catálogo está sendo atualizado. Tente novamente em alguns minutos.";
export const UNAVAILABLE_MESSAGE = "Não foi possível salvar agora, tente de novo em instantes.";

function validationMessage(error: unknown): string {
  const errors = (error as { response?: { data?: { errors?: unknown } } } | null)?.response?.data
    ?.errors;
  if (Array.isArray(errors)) {
    for (const item of errors) {
      const message = (item as { message?: unknown } | null)?.message;
      if (typeof message === "string" && message) return message;
    }
  }
  return "Alguns dados não foram aceitos. Confira os campos e tente de novo.";
}

/** Entende o erro de uma gravação no catálogo e devolve o que a tela deve fazer e dizer. */
export function classifyCatalogError(error: unknown): CatalogError {
  const status = apiErrorStatus(error);
  const code = apiErrorCode(error);
  const planLimit = parsePlanLimit(error);
  if (planLimit) return { kind: "plan-limit", message: apiErrorMessage(error), planLimit };
  if (status === 412 || code === "VERSION_CONFLICT") {
    return { kind: "version-conflict", message: VERSION_CONFLICT_MESSAGE, planLimit: null };
  }
  if (code === "CATALOG_NOT_MIGRATED") {
    return { kind: "not-migrated", message: NOT_MIGRATED_MESSAGE, planLimit: null };
  }
  if (status === 503 || code === "MAAXIS_UNAVAILABLE") {
    return { kind: "unavailable", message: UNAVAILABLE_MESSAGE, planLimit: null };
  }
  if (status === 422 || code === "VALIDATION_ERROR") {
    return { kind: "validation", message: validationMessage(error), planLimit: null };
  }
  return { kind: "other", message: apiErrorMessage(error), planLimit: null };
}

// ---- Categorias -------------------------------------------------------------------------------------------

/** Mensagem de erro do nome da categoria, ou `null` se serve. */
export function validateCategoryName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2) return "Nome da categoria muito curto.";
  if (trimmed.length > CATEGORY_NAME_MAX) {
    return `O nome da categoria pode ter até ${CATEGORY_NAME_MAX} caracteres.`;
  }
  return null;
}

export function sortCategories(categories: ProducerCategory[]): ProducerCategory[] {
  return [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
}
