// Lógica pura da agenda do produtor (horários da semana, exceções e ações). Testada com `node --test`.
// Datas são "AAAA-MM-DD" e horas "HH:mm" no relógio de Brasília (o servidor grava esse relógio como UTC).

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type Turn = { start: string; end: string };
export type WeekDraft = Record<Weekday, Turn[]>;
export type WeekSlot = { dayOfWeek: Weekday; startTime: string; endTime: string };
export type CalendarKind = "CLOSED" | "HOURS" | "BLOCK";
export type CalendarEntry = {
  id: string;
  date: string;
  kind: CalendarKind;
  start_time: string | null;
  end_time: string | null;
  note: string | null;
};
export type Status = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELED" | "COMPLETED";
export type Action = "confirm" | "reject" | "reschedule" | "complete" | "cancel";

/** Segunda primeiro, domingo por último (como as pessoas leem a semana). */
export const WEEK_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
export const DAY_NAMES: readonly [string, string, string, string, string, string, string] = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
export const STATUS_LABEL: Record<Status, string> = {
  PENDING: "Pendente",
  CONFIRMED: "Confirmado",
  COMPLETED: "Concluído",
  CANCELED: "Cancelado",
  REJECTED: "Recusado",
};
export const STATUS_ORDER: Status[] = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELED", "REJECTED"];

export const BUFFER_OPTIONS = [0, 5, 10, 15, 30, 45, 60];
export const NOTICE_OPTIONS = [0, 30, 60, 120, 240, 720, 1440, 2880];
export const HORIZON_OPTIONS = [7, 15, 30, 60, 90, 180];
export const STEP_OPTIONS = [10, 15, 20, 30, 60];

export function durationLabel(minutes: number): string {
  if (minutes === 0) return "Nenhum";
  if (minutes % 1440 === 0) return minutes === 1440 ? "1 dia" : `${minutes / 1440} dias`;
  if (minutes % 60 === 0) return minutes === 60 ? "1 hora" : `${minutes / 60} horas`;
  return `${minutes} min`;
}

export const emptyWeek = (): WeekDraft => ({ 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] });

const byStart = (a: Turn, b: Turn) => a.start.localeCompare(b.start);

export function weekFromSlots(slots: WeekSlot[]): WeekDraft {
  const week = emptyWeek();
  for (const slot of slots) week[slot.dayOfWeek].push({ start: slot.startTime, end: slot.endTime });
  for (const day of WEEK_ORDER) week[day].sort(byStart);
  return week;
}

export function slotsFromWeek(week: WeekDraft): WeekSlot[] {
  return WEEK_ORDER.flatMap((dayOfWeek) =>
    week[dayOfWeek].map((turn) => ({ dayOfWeek, startTime: turn.start, endTime: turn.end })),
  );
}

export const sameWeek = (a: WeekDraft, b: WeekDraft): boolean =>
  WEEK_ORDER.every(
    (day) =>
      JSON.stringify([...a[day]].sort(byStart)) === JSON.stringify([...b[day]].sort(byStart)),
  );

/** Ligar um dia copia o horário de um dia já aberto (ou sugere 09:00 às 18:00). */
export function toggleDay(week: WeekDraft, day: Weekday, open: boolean): WeekDraft {
  if (!open) return { ...week, [day]: [] };
  if (week[day].length > 0) return week;
  const model = WEEK_ORDER.map((d) => week[d]).find((turns) => turns.length > 0);
  return {
    ...week,
    [day]: (model ?? [{ start: "09:00", end: "18:00" }]).map((turn) => ({ ...turn })),
  };
}

const hhmm = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export function addTurn(week: WeekDraft, day: Weekday): WeekDraft {
  const last = week[day][week[day].length - 1];
  const start = last ? Math.min(Number(last.end.slice(0, 2)) + 1, 22) : 9;
  return {
    ...week,
    [day]: [...week[day], { start: hhmm(start), end: hhmm(Math.min(start + 3, 23)) }],
  };
}

export function updateTurn(
  week: WeekDraft,
  day: Weekday,
  index: number,
  change: Partial<Turn>,
): WeekDraft {
  return {
    ...week,
    [day]: week[day].map((turn, i) => (i === index ? { ...turn, ...change } : turn)),
  };
}

export function removeTurn(week: WeekDraft, day: Weekday, index: number): WeekDraft {
  return { ...week, [day]: week[day].filter((_, i) => i !== index) };
}

export function copyDay(week: WeekDraft, from: Weekday, target: "all" | "weekdays"): WeekDraft {
  const days: Weekday[] = target === "all" ? WEEK_ORDER : [1, 2, 3, 4, 5];
  const next = { ...week };
  for (const day of days) next[day] = week[from].map((turn) => ({ ...turn }));
  return next;
}

/** Digitação no celular: "930" vira "9:30" ao completar; só dígitos e dois-pontos automáticos. */
export function maskTime(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 4);
  return digits.length <= 2 ? digits : `${digits.slice(0, -2)}:${digits.slice(-2)}`;
}

export function maskDate(text: string): string {
  const d = text.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export const isTime = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function turnsError(turns: Turn[]): string | null {
  if (turns.some((turn) => !isTime(turn.start) || !isTime(turn.end))) {
    return "Preencha o início e o fim no formato 09:00.";
  }
  const sorted = [...turns].sort(byStart);
  let previousEnd = "";
  for (const turn of sorted) {
    if (turn.end <= turn.start) return "O fim precisa ser depois do início.";
    if (turn.start < previousEnd) return "Dois horários deste dia estão um em cima do outro.";
    previousEnd = turn.end;
  }
  return null;
}

export const weekHasError = (week: WeekDraft): boolean =>
  WEEK_ORDER.some((day) => turnsError(week[day]) !== null);

export const turnsLabel = (turns: Turn[]): string =>
  turns.length === 0
    ? "Fechado"
    : [...turns]
        .sort(byStart)
        .map((turn) => `${turn.start} às ${turn.end}`)
        .join(" e ");

/** Como o cliente vê a semana. */
export const previewLines = (week: WeekDraft) =>
  WEEK_ORDER.map((day) => ({ day: DAY_NAMES[day], text: turnsLabel(week[day]) }));

/** Data de hoje no relógio da loja (Brasília, UTC-3 sem horário de verão). */
export const wallNow = (now: Date = new Date()): Date => new Date(now.getTime() - 3 * 3_600_000);
export const todayKey = (now: Date = new Date()): string => wallNow(now).toISOString().slice(0, 10);

export function addDaysKey(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export const weekdayOf = (date: string): Weekday =>
  new Date(`${date}T00:00:00.000Z`).getUTCDay() as Weekday;

export const shortDate = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

export function dayTitle(date: string, today: string = todayKey()): string {
  const name =
    date === today ? "Hoje" : date === addDaysKey(today, 1) ? "Amanhã" : DAY_NAMES[weekdayOf(date)];
  return `${name}, ${shortDate(date)}`;
}

/** "30/12/2026" → "2026-12-30"; data impossível → null. */
export function parseBrDate(text: string): string | null {
  const match = text.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  const date = new Date(`${iso}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

export type ExceptionGroup = {
  key: string;
  from: string;
  to: string;
  kind: CalendarKind;
  turns: Turn[];
  note: string | null;
  ids: string[];
};

/** Junta turnos da mesma data e dias seguidos iguais (férias aparece como um período só). */
export function groupExceptions(entries: CalendarEntry[]): ExceptionGroup[] {
  const perDay = new Map<string, ExceptionGroup>();
  for (const entry of entries) {
    const key = `${entry.date}|${entry.kind}|${entry.note ?? ""}`;
    const group = perDay.get(key) ?? {
      key,
      from: entry.date,
      to: entry.date,
      kind: entry.kind,
      turns: [],
      note: entry.note,
      ids: [],
    };
    group.ids.push(entry.id);
    if (entry.start_time && entry.end_time) {
      group.turns.push({ start: entry.start_time, end: entry.end_time });
    }
    perDay.set(key, group);
  }
  const groups: ExceptionGroup[] = [];
  const signature = (g: ExceptionGroup) =>
    `${g.kind}|${g.note ?? ""}|${JSON.stringify([...g.turns].sort(byStart))}`;
  for (const day of [...perDay.values()].sort((a, b) => a.from.localeCompare(b.from))) {
    const previous = groups.find(
      (g) => signature(g) === signature(day) && addDaysKey(g.to, 1) === day.from,
    );
    if (previous) {
      previous.to = day.from;
      previous.ids.push(...day.ids);
    } else {
      groups.push(day);
    }
  }
  return groups;
}

export function exceptionLabel(group: ExceptionGroup): { when: string; what: string } {
  const when =
    group.from === group.to
      ? `${DAY_NAMES[weekdayOf(group.from)]}, ${shortDate(group.from)}`
      : `De ${shortDate(group.from)} a ${shortDate(group.to)}`;
  const what =
    group.kind === "CLOSED"
      ? "Fechado"
      : group.kind === "HOURS"
        ? `Horário especial: ${turnsLabel(group.turns)}`
        : `Bloqueado: ${turnsLabel(group.turns)}`;
  return { when, what: group.note ? `${what} (${group.note})` : what };
}

export const affectedMessage = (count: number): string | null =>
  count === 0
    ? null
    : `${count === 1 ? "1 agendamento cai" : `${count} agendamentos caem`} nesse período. ${
        count === 1 ? "Ele continua marcado" : "Eles continuam marcados"
      }: cancele ou remarque na agenda, se precisar.`;

/** Ações que fazem sentido para o agendamento. */
export function actionsFor(appointment: { status: Status; startsAt: string | null }): Action[] {
  const move: Action[] = appointment.startsAt ? ["reschedule"] : [];
  if (appointment.status === "PENDING") return ["confirm", "reject", ...move];
  if (appointment.status === "CONFIRMED") return ["complete", ...move, "cancel"];
  return [];
}

export const ACTION_LABEL: Record<Action, string> = {
  confirm: "Confirmar",
  reject: "Recusar",
  reschedule: "Remarcar",
  complete: "Concluir",
  cancel: "Cancelar",
};

/** "HH:mm" de um horário devolvido pela API (relógio de parede gravado como UTC). */
export const timeOf = (iso: string): string => iso.slice(11, 16);
export const dateOf = (iso: string): string => iso.slice(0, 10);

export type AgendaItem = { status: Status; startsAt: string | null; createdAt: string };

/** Filtra por status e agrupa por dia, em ordem de horário (pedido sem horário entra no dia em que chegou). */
export function agendaDays<T extends AgendaItem>(items: T[], statuses: Status[]) {
  const days = new Map<string, T[]>();
  const visible = statuses.length ? items.filter((i) => statuses.includes(i.status)) : items;
  const when = (item: T) => item.startsAt ?? item.createdAt;
  for (const item of [...visible].sort((a, b) => when(a).localeCompare(when(b)))) {
    const key = dateOf(when(item));
    days.set(key, [...(days.get(key) ?? []), item]);
  }
  return [...days.entries()].map(([date, data]) => ({ date, data }));
}
