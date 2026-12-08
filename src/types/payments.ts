// Recebimentos (F5): formato que o app usa para o Pix da comanda. Só tipos; a leitura tolerante da API fica em `lib/pix.ts`.

/** Estado dos recebimentos da empresa na conta Maaxis. */
export type PaymentsStatus = "NOT_CONFIGURED" | "PENDING" | "ACTIVE" | "ERROR";

/** `payments` de `GET /producer/store` e `GET /me` (por empresa). */
export interface Payments {
  status: PaymentsStatus;
  /** Formas que a conta conectada recebe (`PIX`, `BOLETO`, `CARD`). */
  methods: string[];
  /** O app pode oferecer "Cobrar no Pix" (plano com recebimentos e conta conectada). */
  enabled: boolean;
}

export type PixStatus =
  "CREATING" | "PENDING" | "PAID" | "CANCELED" | "EXPIRED" | "FAILED" | "REFUNDED";

/** `pix` de uma comanda. */
export interface PixInfo {
  status: PixStatus;
  amountCents: number;
  expiresAt: string | null;
  paidAt: string | null;
  refundedCents: number;
}

/** O que toda comanda diz sobre recebimento: `paid_at`, `paid_via` e `pix`. */
export interface ComandaPayment {
  paidAt: string | null;
  paidVia: "PIX" | null;
  pix: PixInfo | null;
}

/** Resposta de `POST /producer/comandas/{id}/pix`. */
export interface PixCharge {
  /** `true` quando o servidor devolveu o mesmo Pix de antes. */
  reused: boolean;
  pix: PixInfo;
  /** Pix copia-e-cola; `null` se o servidor não mandou um código utilizável. */
  copyPaste: string | null;
  /** Imagem pronta para `<img src>` (`data:image/png;base64,...`); `null` sem QR válido. */
  qrDataUri: string | null;
}
