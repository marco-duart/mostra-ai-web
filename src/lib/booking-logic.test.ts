import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cancelErrorMessage,
  dateLabel,
  endTime,
  firstFreeDate,
  groupSlots,
  splitAppointments,
  storeToday,
  totalMinutes,
  unavailableLabel,
  whenLabel,
} from "./booking-logic.ts";

describe("agendar (cliente)", () => {
  it("hoje é o dia em Brasília", () => {
    assert.equal(storeToday(new Date("2026-12-29T02:00:00Z")), "2026-12-28");
    assert.equal(dateLabel("2026-12-28", "2026-12-28"), "Hoje, 28/12");
    assert.equal(dateLabel("2026-12-30", "2026-12-28"), "qua, 30/12");
  });

  it("horários agrupados por período", () => {
    assert.deepEqual(
      groupSlots(["09:00", "13:00", "19:00"]).map((g) => g.title),
      ["Manhã", "Tarde", "Noite"],
    );
    assert.equal(groupSlots([]).length, 0);
  });

  it("primeiro dia com horário e motivo dos sem horário", () => {
    assert.equal(
      firstFreeDate([
        { date: "a", free: 0 },
        { date: "b", free: 2 },
      ]),
      "b",
    );
    assert.equal(unavailableLabel("FULL"), "lotado");
  });

  it("resumo: duração total e término", () => {
    assert.equal(totalMinutes([{ duration: 30 }, { duration: 45 }, {}]), 75);
    assert.equal(endTime("09:30", 75), "10:45");
    assert.equal(
      whenLabel("2026-12-30T09:00:00.000Z", "2026-12-30T10:00:00.000Z", "2026-12-28"),
      "qua, 30/12, 09:00 às 10:00",
    );
  });

  it("separa próximos do histórico e explica o erro ao cancelar", () => {
    const { upcoming, history } = splitAppointments([
      { status: "CANCELED" as const },
      { status: "PENDING" as const },
    ]);
    assert.equal(upcoming.length, 1);
    assert.equal(history.length, 1);
    assert.match(cancelErrorMessage("APPOINTMENT_ALREADY_STARTED"), /já passou/);
  });
});
