// Lógica pura do agendamento pelo cliente (dias, horários e textos). Testada com `node --test`.
// Datas "AAAA-MM-DD" e horas "HH:mm" no relógio de Brasília.

export type DayAvailability = {
  date: string;
  free: number;
  reason?: "CLOSED" | "FULL" | "PAST" | "TOO_FAR";
};

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** Hoje no relógio da loja (Brasília, UTC-3). */
export const storeToday = (now: Date = new Date()): string =>
  new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

export function nextDate(date: string, days = 1): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function dateLabel(date: string, today: string = storeToday()): string {
  const day = `${date.slice(8, 10)}/${date.slice(5, 7)}`;
  if (date === today) return `Hoje, ${day}`;
  if (date === nextDate(today)) return `Amanhã, ${day}`;
  return `${WEEKDAYS[new Date(`${date}T00:00:00.000Z`).getUTCDay()]}, ${day}`;
}

export const unavailableLabel = (reason: DayAvailability["reason"]): string =>
  reason === "FULL" ? "lotado" : reason === "CLOSED" ? "fechado" : "sem horário";

export const firstFreeDate = (days: DayAvailability[]): string | null =>
  days.find((day) => day.free > 0)?.date ?? null;

/** Manhã, tarde e noite (só os períodos que têm horário). */
export function groupSlots(slots: string[]): { title: string; slots: string[] }[] {
  const groups = [
    { title: "Manhã", slots: slots.filter((s) => s < "12:00") },
    { title: "Tarde", slots: slots.filter((s) => s >= "12:00" && s < "18:00") },
    { title: "Noite", slots: slots.filter((s) => s >= "18:00") },
  ];
  return groups.filter((group) => group.slots.length > 0);
}

export const totalMinutes = (services: { duration?: number | null }[]): number =>
  services.reduce((sum, service) => sum + (service.duration ?? 0), 0);

export function endTime(start: string, minutes: number): string {
  const total = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)) + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Quando: "qua, 30/12, 09:00 às 10:00" (ou de um ISO gravado como relógio de parede). */
export function whenLabel(
  iso: string,
  endIso?: string | null,
  today: string = storeToday(),
): string {
  const time = endIso ? `${iso.slice(11, 16)} às ${endIso.slice(11, 16)}` : iso.slice(11, 16);
  return `${dateLabel(iso.slice(0, 10), today)}, ${time}`;
}

export type BookingStatus = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELED" | "COMPLETED";

export const CLIENT_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: "Aguardando confirmação",
  CONFIRMED: "Confirmado",
  REJECTED: "Recusado pela loja",
  CANCELED: "Cancelado",
  COMPLETED: "Concluído",
};

/** Próximos (pendentes e confirmados) primeiro; o resto é histórico. */
export function splitAppointments<T extends { status: BookingStatus }>(items: T[]) {
  const active = (item: T) => item.status === "PENDING" || item.status === "CONFIRMED";
  return { upcoming: items.filter(active), history: items.filter((item) => !active(item)) };
}

export const cancelErrorMessage = (code: string | undefined): string =>
  code === "APPOINTMENT_ALREADY_STARTED"
    ? "O horário já passou. Fale direto com a loja."
    : code === "APPOINTMENT_INVALID_STATUS"
      ? "Este agendamento já mudou de situação. Atualizamos a lista."
      : "Não foi possível cancelar agora. Tente de novo.";
