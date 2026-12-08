import type { PriceMode } from "./domain";
import type { Entitlement } from "./maaxis";
import type { ComandaPayment, Payments } from "./payments";

export type { PriceMode };

export type UUID = string;
export type ISODateString = string;

export type OfferingType = "PRODUCT" | "SERVICE" | "BOTH";
export type DeliveryMode = "DELIVERY_ONLY" | "PICKUP_ONLY" | "BOTH" | "NEGOTIATE";
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * A loja como a API devolve (`GET /producer/store`). Nome, WhatsApp, logo e cores são da empresa (conta
 * Maaxis) e aparecem também nos outros sistemas; o resto é só do MostraAi.
 */
export interface ProducerStore {
  id: UUID;
  /** Empresa na conta Maaxis (vai no `X-Org-Id`). */
  orgId: UUID;
  slug: string;
  name: string;
  offeringType: OfferingType;
  isConsumption: boolean | null;
  isMixedConsumption: boolean;
  whatsapp: string;
  instagram: string | null;
  logoUrl: string | null;
  backgroundUrl: string | null;
  themePrimaryColor: string;
  themeSecondaryColor: string;
  isActive: boolean;
  /** O assistente "O que você vende?" já foi concluído. */
  setupCompleted: boolean;
  disabledAt: ISODateString | null;
  disableReason: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  entitlement: Entitlement | null;
  /** Recebimentos da empresa (F5). `null` em servidor antigo: a tela não oferece Pix. */
  payments: Payments | null;
}

export type UpdateStoreDto = Partial<{
  name: string;
  offeringType: OfferingType;
  isConsumption: boolean | null;
  whatsapp: string;
  instagram: string | null;
  logoUrl: string | null;
  backgroundUrl: string | null;
  themePrimaryColor: string;
  themeSecondaryColor: string;
}>;

/** Situação de categoria e produto no catálogo da conta (arquivados nem chegam ao painel). */
export type CatalogStatus = "ACTIVE" | "PAUSED";

export interface ProducerCategory {
  /** Id do catálogo da conta Maaxis (uuid v7). */
  id: UUID;
  storeId: UUID;
  name: string;
  sortOrder: number;
  /** `status === "ACTIVE"`: categoria pausada não aparece na vitrine. */
  isAvailable: boolean;
  status: CatalogStatus;
  /** Versão do catálogo; vai no `If-Match` ao editar. */
  version: number;
}

export interface CreateCategoryDto {
  /** Até 60 caracteres. */
  name: string;
}

export interface ReorderCategoriesDto {
  ids: UUID[];
}

export interface ProducerLocationSchedule {
  id: UUID;
  dayOfWeek: DayOfWeek;
  openTime: string;
  closeTime: string;
}

export interface ProducerLocation {
  id: UUID;
  storeId: UUID;
  name: string;
  address: string;
  googleMapsUrl: string;
  deliveryMode: DeliveryMode;
  isCurrentActive: boolean;
  isOpenNow: boolean;
  schedules?: ProducerLocationSchedule[];
}

export interface CreateLocationDto {
  name: string;
  address: string;
  googleMapsUrl: string;
  deliveryMode: DeliveryMode;
}

export type UpdateLocationDto = Partial<CreateLocationDto>;

// PRODUCT = item de venda comum; SERVICE = item da Agenda (agendamento). Só
// relevante quando a loja é offeringType SERVICE ou BOTH - mesma distinção
// usada no mobile (ver mostra-ai-mobile/src/types/product.ts).
export type ProductItemType = "PRODUCT" | "SERVICE";

export interface ProducerProduct {
  id: UUID;
  storeId: UUID;
  categoryId: UUID | null;
  name: string;
  description: string | null;
  /** Em reais. Item "sob orçamento" (`priceMode === "QUOTE"`) vem com `0`: mostre "Sob orçamento". */
  price: number;
  priceMode: PriceMode;
  /** Unidade de venda ("un", "kg", "h"), até 10 caracteres. */
  unit: string | null;
  /** Descrição longa (até 5000 caracteres). */
  details: string | null;
  imageUrl: string | null;
  /** Calculado pelo servidor: ativo e sem "esgotado até" valendo. */
  isAvailable: boolean;
  status: CatalogStatus;
  /** `AAAA-MM-DD`: esgotado até esse dia (inclusive); `null` = sem data. */
  soldOutUntil: string | null;
  trackStock: boolean;
  /** Saldo em texto com 3 casas ("7.000"); pode ser negativo. Só o produtor vê; `null` sem controle. */
  stockQuantity: string | null;
  sortOrder: number;
  /** Versão do catálogo; vai no `If-Match` ao editar. */
  version: number;
  itemType: ProductItemType;
  // Só fazem sentido quando itemType === "SERVICE".
  isSchedulable: boolean | null;
  durationMinutes: number | null;
}

export interface CreateProductDto {
  name: string;
  description?: string | null;
  /** Dispensado com `priceMode: "QUOTE"`. */
  price?: number;
  priceMode?: PriceMode;
  categoryId?: UUID | null;
  imageUrl?: string | null;
  unit?: string;
  details?: string;
  /** `AAAA-MM-DD`. */
  soldOutUntil?: string;
  sortOrder?: number;
  /** `false` cria o produto pausado. */
  isAvailable?: boolean;
  /** Exige `catalog.stock` no plano (senão `403 PLAN_LIMIT`). */
  trackStock?: boolean;
  /** Só na criação e só com `trackStock`. O saldo depois só muda por movimento de estoque. */
  initialStock?: number;
}

export type UpdateProductDto = Partial<Omit<CreateProductDto, "initialStock" | "soldOutUntil">> & {
  /** `null` limpa o "esgotado até". */
  soldOutUntil?: string | null;
};

/** Resposta de `POST /producer/products/upload-image`. */
export interface UploadedProductImage {
  imageUrl: string;
  imagePublicId: string | null;
}

/**
 * Configuração de Agenda do produto - endpoint separado
 * (PATCH /producer/products/:id/scheduling) porque não faz parte da edição
 * comum de produto (nome/preço/foto), mesma separação usada pelo mobile.
 */
export interface UpdateProductSchedulingDto {
  itemType?: ProductItemType;
  isSchedulable?: boolean;
  durationMinutes?: number;
}

// ---- Mesas (Tables) + Chamados (Chama Garçom) ----------------------------

export type TableStatus = "OPEN" | "CLOSED";

export interface TableMemberSummary {
  storeMemberId: UUID;
  name: string | null;
  role: string | null;
}

export interface ProducerTable {
  id: UUID;
  name: string;
  status: TableStatus;
  currentToken: string | null;
  openedAt: string | null;
  locationId: UUID;
  locationName: string;
  members: TableMemberSummary[];
}

export interface CreateTableDto {
  locationId: UUID;
  name: string;
}

/**
 * Item da fila de atendimento (ex.: chamada de garçom). No mobile isso só
 * existe no app Partner (StoreMember); na web, o dono da loja enxerga a
 * fila inteira direto pelo painel, sem precisar virar parceiro dela.
 */
export interface QueueItem {
  id: UUID;
  tableId: UUID;
  tableName: string;
  createdAt: ISODateString;
}

// ---- Equipe (Team / Partners) --------------------------------------------

/** Pessoa da empresa que atua no MostraAi (`GET /producer/team`). */
export interface TeamMember {
  userId: UUID;
  name: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  /** Papel na empresa (`OWNER`, `ADMIN`, `MEMBER`). */
  role: string;
  /** `admin` (dono/administrador) ou `partner` (garçom, cozinha...). */
  appRole: string;
  /** Função na loja ("Garçom"). */
  label: string | null;
  /** `null` = taxa ainda não definida (a pessoa não abre comanda). */
  serviceFeePercent: number | null;
  /** Vínculo do parceiro com a loja, usado para atribuir mesas; `null` se ainda não existe. */
  storeMemberId: UUID | null;
}

export interface TeamInvitation {
  id: string;
  email: string | null;
  phone: string | null;
  label: string;
  serviceFeePercent: number | null;
  expiresAt: ISODateString;
}

export interface Team {
  members: TeamMember[];
  pendingInvitations: TeamInvitation[];
}

export interface InviteResult {
  id: string;
  /** Link do convite: para convite por WhatsApp, é o que se manda. */
  inviteUrl: string;
  expiresAt: ISODateString;
  label: string;
  serviceFeePercent: number | null;
}

// ---- Agenda (Appointments + Availability) --------------------------------

export type AppointmentStatus = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELED" | "COMPLETED";

export interface AppointmentItem {
  id: UUID;
  productId: UUID | null;
  productNameSnapshot: string;
  durationMinutesSnapshot: number | null;
  isSchedulableSnapshot: boolean;
  sortOrder: number;
}

export interface Appointment {
  id: UUID;
  storeId: UUID;
  locationId: UUID;
  locationName: string;
  customerId: UUID;
  customerName: string | null;
  customerEmail: string | null;
  status: AppointmentStatus;
  isEstimateRequest: boolean;
  startsAt: ISODateString | null;
  endsAt: ISODateString | null;
  estimatedCompletionAt: ISODateString | null;
  customerNotes: string | null;
  producerNotes: string | null;
  createdAt: ISODateString;
  items: AppointmentItem[];
}

export interface ListAppointmentsParams {
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  status?: AppointmentStatus;
  locationId?: UUID;
}

// Turno em que uma Localização aceita agendamento - diferente do horário de
// funcionamento (ProducerLocationSchedule).
export interface LocationAvailabilitySlot {
  id?: UUID;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

// ---- Comanda Digital -------------------------------------------------------

export type ComandaStatus = "OPEN" | "CLOSED";

export interface ComandaSummary {
  id: UUID;
  status: ComandaStatus;
  tableId: UUID | null;
  tableName: string;
  responsibleName: string;
  openedAt: string;
  closedAt: string | null;
  itemCount: number;
  subtotal: number;
  serviceFee: number;
  total: number;
  /** Recebimento (F5): `paid_at`, `paid_via` e `pix`. Servidor antigo = sem pagamento. */
  payment: ComandaPayment;
}

export interface ComandaDiscount {
  type: "PERCENT" | "AMOUNT";
  value: number;
  reason: string | null;
}

export interface ComandaItem {
  id: UUID;
  name: string;
  unitPrice: number;
  quantity: number;
  notes: string | null;
  status: "ACTIVE" | "CANCELED";
  discount: ComandaDiscount | null;
  lineGross: number;
  lineDiscount: number;
  lineNet: number;
  addedByName: string | null;
  canceledByName: string | null;
  cancelReason: string | null;
}

export interface ComandaDetail extends ComandaSummary {
  serviceFeePercent: number;
  serviceFeeApplied: boolean;
  closedByName: string | null;
  closedByOwner: boolean;
  discount: (ComandaDiscount & { byName: string | null }) | null;
  items: ComandaItem[];
  totals: {
    gross: number;
    itemDiscounts: number;
    comandaDiscount: number;
    discountTotal: number;
    subtotal: number;
    serviceFee: number;
    total: number;
  };
}

export interface ComandaReportBucket {
  comandas: number;
  gross: number;
  sales: number;
  discounts: number;
  serviceFee: number;
  total: number;
  averageTicket: number;
  feeWaived: number;
}

export interface ComandaReport {
  from: string;
  to: string;
  general: ComandaReportBucket;
  byWaiter: (ComandaReportBucket & { memberId: UUID | null; name: string })[];
}

export interface ComandaFilter {
  status?: ComandaStatus;
  from?: string;
  to?: string;
}
