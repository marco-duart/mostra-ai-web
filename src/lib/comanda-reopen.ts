import type { ComandaPayment } from "../types/payments.ts";

export const PAID_REOPEN_MESSAGE =
  "Comanda paga no Pix não pode ser reaberta; faça a devolução primeiro.";

export const REOPEN_CONFIRM_MESSAGE =
  "Reabrir esta comanda? A venda sai do resumo do Dita, o estoque volta e um Pix pendente é cancelado. " +
  "Depois é só ajustar e fechar de novo.";

export type ReopenOffer = { kind: "button" } | { kind: "paid" } | { kind: "none" };

/** Só comanda fechada; paga no Pix não reabre (a devolução integral libera). */
export function reopenOffer(status: "OPEN" | "CLOSED", payment: ComandaPayment): ReopenOffer {
  if (status !== "CLOSED") return { kind: "none" };
  if (payment.pix?.status === "REFUNDED") return { kind: "button" };
  const paid = payment.paidAt !== null || payment.pix?.status === "PAID";
  return paid ? { kind: "paid" } : { kind: "button" };
}
