import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  actionsFor,
  addTurn,
  affectedMessage,
  agendaDays,
  copyDay,
  dayTitle,
  durationLabel,
  emptyWeek,
  exceptionLabel,
  groupExceptions,
  maskDate,
  maskTime,
  parseBrDate,
  previewLines,
  sameWeek,
  slotsFromWeek,
  todayKey,
  toggleDay,
  turnsError,
  weekFromSlots,
  type CalendarEntry,
} from "./agenda-logic.ts";

describe("horários da semana", () => {
  const week = weekFromSlots([
    { dayOfWeek: 1, startTime: "14:00", endTime: "18:00" },
    { dayOfWeek: 1, startTime: "09:00", endTime: "12:00" },
  ]);

  it("ida e volta, em ordem", () => {
    assert.deepEqual(
      slotsFromWeek(week).map((s) => s.startTime),
      ["09:00", "14:00"],
    );
    assert.ok(sameWeek(week, weekFromSlots(slotsFromWeek(week))));
    assert.ok(!sameWeek(week, emptyWeek()));
  });

  it("ligar um dia copia um dia aberto; desligar limpa", () => {
    assert.equal(toggleDay(week, 3, true)[3].length, 2);
    assert.deepEqual(toggleDay(emptyWeek(), 3, true)[3], [{ start: "09:00", end: "18:00" }]);
    assert.equal(toggleDay(week, 1, false)[1].length, 0);
  });

  it("copiar para dias úteis e para todos", () => {
    const weekdays = copyDay(week, 1, "weekdays");
    assert.equal(weekdays[5].length, 2);
    assert.equal(weekdays[6].length, 0);
    assert.equal(copyDay(week, 1, "all")[0].length, 2);
  });

  it("adiciona turno depois do último, sem sobrepor", () => {
    assert.equal(turnsError(addTurn(week, 1)[1]), null);
  });

  it("validações em português", () => {
    assert.match(turnsError([{ start: "12:00", end: "09:00" }]) ?? "", /depois do início/);
    assert.match(
      turnsError([
        { start: "09:00", end: "12:00" },
        { start: "11:00", end: "13:00" },
      ]) ?? "",
      /em cima/,
    );
    assert.match(turnsError([{ start: "9", end: "" }]) ?? "", /formato/);
  });

  it("prévia do cliente", () => {
    const lines = previewLines(week);
    assert.deepEqual(lines[0], { day: "Segunda", text: "09:00 às 12:00 e 14:00 às 18:00" });
    assert.equal(lines[6].text, "Fechado");
  });
});

describe("datas e digitação", () => {
  it("máscaras", () => {
    assert.equal(maskTime("0930"), "09:30");
    assert.equal(maskTime("930"), "9:30");
    assert.equal(maskDate("30122026"), "30/12/2026");
    assert.equal(parseBrDate("30/12/2026"), "2026-12-30");
    assert.equal(parseBrDate("31/02/2026"), null);
  });

  it("hoje é o dia em Brasília", () => {
    assert.equal(todayKey(new Date("2026-12-29T01:00:00Z")), "2026-12-28");
    assert.equal(dayTitle("2026-12-28", "2026-12-28"), "Hoje, 28/12");
    assert.equal(dayTitle("2026-12-29", "2026-12-28"), "Amanhã, 29/12");
  });

  it("rótulos de duração", () => {
    assert.deepEqual([0, 30, 60, 120, 1440].map(durationLabel), [
      "Nenhum",
      "30 min",
      "1 hora",
      "2 horas",
      "1 dia",
    ]);
  });
});

describe("exceções e agenda", () => {
  const entry = (id: string, date: string, over: Partial<CalendarEntry> = {}): CalendarEntry => ({
    id,
    date,
    kind: "CLOSED",
    start_time: null,
    end_time: null,
    note: null,
    ...over,
  });

  it("dias seguidos viram um período", () => {
    const groups = groupExceptions([
      entry("a", "2026-12-30"),
      entry("b", "2026-12-31"),
      entry("c", "2027-01-05"),
    ]);
    assert.equal(groups.length, 2);
    assert.deepEqual(groups[0].ids, ["a", "b"]);
    assert.equal(exceptionLabel(groups[0]).when, "De 30/12 a 31/12");
  });

  it("turnos da mesma data ficam juntos", () => {
    const [group] = groupExceptions([
      entry("a", "2026-12-30", { kind: "BLOCK", start_time: "12:00", end_time: "13:00" }),
    ]);
    assert.equal(exceptionLabel(group).what, "Bloqueado: 12:00 às 13:00");
  });

  it("aviso de agendamentos afetados", () => {
    assert.equal(affectedMessage(0), null);
    assert.match(affectedMessage(2) ?? "", /2 agendamentos caem/);
  });

  it("ações por status", () => {
    const startsAt = "2026-12-30T10:00:00.000Z";
    assert.deepEqual(actionsFor({ status: "PENDING", startsAt }), [
      "confirm",
      "reject",
      "reschedule",
    ]);
    assert.deepEqual(actionsFor({ status: "CONFIRMED", startsAt: null }), ["complete", "cancel"]);
    assert.deepEqual(actionsFor({ status: "CANCELED", startsAt }), []);
  });

  it("agrupa por dia, em ordem de horário, com filtro", () => {
    const item = (status: "PENDING" | "CANCELED", startsAt: string) => ({
      status,
      startsAt,
      createdAt: startsAt,
    });
    const days = agendaDays(
      [
        item("PENDING", "2026-12-30T14:00:00.000Z"),
        item("PENDING", "2026-12-30T09:00:00.000Z"),
        item("CANCELED", "2026-12-31T09:00:00.000Z"),
      ],
      ["PENDING"],
    );
    assert.equal(days.length, 1);
    assert.equal(days[0].data[0].startsAt, "2026-12-30T09:00:00.000Z");
  });
});
