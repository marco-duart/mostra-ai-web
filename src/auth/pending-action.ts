import type { KeyValueStorage } from "./storage.ts";

const KEY = "mostraai:pendingAction";

/** Seleção de um agendamento que ficou esperando o login. */
export interface PendingSchedule {
  kind: "schedule";
  /** Loja do agendamento: a seleção só vale de volta na mesma loja. */
  slug: string;
  serviceIds: string[];
  locationId: string | null;
  /** AAAA-MM-DD */
  date: string | null;
  /** HH:mm */
  slot: string | null;
  notes: string;
}

export type PendingAction = PendingSchedule;

/** Guarda a ação para concluir quando a pessoa voltar do login. */
export function savePendingAction(storage: KeyValueStorage, action: PendingAction): void {
  try {
    storage.setItem(KEY, JSON.stringify(action));
  } catch {
    // Sem armazenamento: a pessoa volta e escolhe de novo.
  }
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

const stringOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null);

/** Lê (sem apagar: o modo estrito do React lê mais de uma vez) a ação pendente desta loja. */
export function peekPendingSchedule(
  storage: KeyValueStorage,
  slug: string,
): PendingSchedule | null {
  let raw: string | null;
  try {
    raw = storage.getItem(KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (data.kind !== "schedule" || data.slug !== slug || !isStringArray(data.serviceIds))
      return null;
    return {
      kind: "schedule",
      slug,
      serviceIds: data.serviceIds,
      locationId: stringOrNull(data.locationId),
      date: stringOrNull(data.date),
      slot: stringOrNull(data.slot),
      notes: typeof data.notes === "string" ? data.notes : "",
    };
  } catch {
    return null;
  }
}

export function clearPendingAction(storage: KeyValueStorage): void {
  try {
    storage.removeItem(KEY);
  } catch {
    // nada a fazer
  }
}
