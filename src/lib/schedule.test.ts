import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appointmentErrorMessage,
  buildAppointmentNotes,
  checkContactPhone,
  combineDateAndSlotToIso,
} from "./schedule.ts";

const apiError = (status: number, data: Record<string, unknown>) => ({
  response: { status, data },
});

describe("agendamento na web", () => {
  it("data e horário viram o mesmo 'horário de parede' em UTC", () => {
    assert.equal(combineDateAndSlotToIso("2026-12-10", "14:30"), "2026-12-10T14:30:00.000Z");
  });

  it("conta com WhatsApp: nada a pedir", () => {
    assert.deepEqual(checkContactPhone("5562999999999", ""), { ok: true, whatsapp: null });
  });
  it("conta sem WhatsApp: o número digitado é obrigatório e válido", () => {
    assert.deepEqual(checkContactPhone(null, "(62) 99999-9999"), {
      ok: true,
      whatsapp: "5562999999999",
    });
    const missing = checkContactPhone(null, "");
    assert.equal(missing.ok, false);
    assert.equal(checkContactPhone("", "123").ok, false);
  });

  it("o número digitado vai junto nas observações", () => {
    assert.equal(buildAppointmentNotes("", null), undefined);
    assert.equal(buildAppointmentNotes("  portão azul ", null), "portão azul");
    assert.equal(
      buildAppointmentNotes("portão azul", "5562999999999"),
      "WhatsApp para contato: 5562999999999\nportão azul",
    );
  });

  it("mensagens de erro amigáveis", () => {
    assert.match(
      appointmentErrorMessage(
        apiError(403, { code: "PLAN_LIMIT", feature: "mostra-ai.appointments" }),
      ),
      /não recebe agendamentos/,
    );
    assert.match(
      appointmentErrorMessage(apiError(409, { message: "Horário indisponível" })),
      /Escolha outro horário/,
    );
    assert.match(appointmentErrorMessage({}), /Não foi possível enviar/);
  });
});
