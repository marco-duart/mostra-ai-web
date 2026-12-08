export type DeliveryMode = "DELIVERY_ONLY" | "PICKUP_ONLY" | "BOTH" | "NEGOTIATE";
export type OfferingType = "PRODUCT" | "SERVICE" | "BOTH";
export type ProductItemType = "PRODUCT" | "SERVICE";
export type PriceMode = "FIXED" | "FROM" | "QUOTE";

export interface StoreIdentity {
  // Exposto pelo backend a partir da correção feita junto com o fluxo de
  // agendamento - necessário pra criar o agendamento (POST /client/appointments
  // exige store_id) já que a página pública só tinha o slug até então.
  id: string;
  name: string;
  whatsapp: string;
  instagram: string | null;
  logo_url: string | null;
  background_url: string | null;
  theme_primary_color: string;
  theme_secondary_color: string;
  offering_type: OfferingType;
  is_consumption: boolean | null;
  is_mixed_consumption: boolean;
}

export interface StoreLocation {
  id: string;
  name: string;
  address: string;
  maps_url: string;
  delivery_mode: DeliveryMode;
  is_open_now: boolean;
  is_current_active: boolean;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  /** `0` quando `price_mode` é `QUOTE` (sob orçamento). */
  price: number;
  /** Ausente em servidor antigo: vale `FIXED`. */
  price_mode?: PriceMode;
  /** "un", "kg", "h"... */
  unit?: string | null;
  image_url: string | null;
  item_type: ProductItemType;
  // Só relevante quando item_type=SERVICE - ver ESPECIFICACAO-AGENDA.md.
  is_schedulable?: boolean | null;
  duration_minutes?: number | null;
}

export interface MenuCategory {
  category_id: string;
  category_name: string;
  sort_order: number;
  products: Product[];
}

/** Vaga aberta do Profyla ("Estamos contratando"), já normalizada por `normalizeJobs` (lib/jobs.ts). */
export interface StoreJob {
  /** Texto (id da vaga no Profyla), nunca uuid. */
  id: string;
  title: string;
  location: string | null;
  modality: string | null;
  regime: string | null;
  /** Sempre http/https. */
  public_url: string;
  /** Instante ISO (UTC) do fim do prazo ("fim do dia em Brasília") ou `null`. */
  closes_at: string | null;
}

export interface StoreCatalog {
  store: StoreIdentity;
  current_location: StoreLocation | null;
  locations: StoreLocation[];
  menu: MenuCategory[];
  /**
   * Vagas abertas ("Estamos contratando"). O servidor antigo não manda o campo: o serviço
   * (`getStoreBySlug`) sempre entrega a lista normalizada, vazia quando não há vagas.
   */
  jobs: StoreJob[];
}

export interface ContactPayload {
  customer_name: string;
  customer_email?: string;
  customer_phone?: string;
  message: string;
}

export interface ApiErrorShape {
  statusCode: number;
  message:
    | string
    | {
        message: string | string[];
        error?: string;
        statusCode?: number;
      };
}

export interface TableAttendanceStatus {
  status: "PENDING" | "ATTENDED";
  created_at: string;
  attended_at: string | null;
}

export interface PublicComandaItem {
  name: string;
  quantity: number;
  notes: string | null;
  unit_price: string;
  line_gross: string;
  line_discount: string;
  line_net: string;
}

export interface PublicComanda {
  service_fee_percent: string;
  items: PublicComandaItem[];
  totals: {
    gross: string;
    discount_total: string;
    subtotal: string;
    service_fee: string;
    total: string;
  };
}

export type AttendanceKind = "CALL_WAITER" | "REQUEST_BILL";

export interface TableInfo {
  store_slug: string;
  store_name: string;
  table_name: string;
  features: { tables: boolean };
  attendances: {
    call_waiter: TableAttendanceStatus | null;
    request_bill: TableAttendanceStatus | null;
  };
  comanda: PublicComanda | null;
}

export interface AttendanceResult {
  id: string;
  status: string;
}
