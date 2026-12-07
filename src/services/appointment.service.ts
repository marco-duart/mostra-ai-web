import { api } from "@/lib/api";
import type { Appointment, CreateAppointmentPayload } from "@/types/client";

/**
 * Cria um agendamento (ou pedido de orçamento/prazo) em nome da pessoa logada na conta Maaxis. O login vai no
 * `Authorization` pelo cliente HTTP (`POST /client/appointments` exige a conta).
 */
export async function createAppointment(payload: CreateAppointmentPayload): Promise<Appointment> {
  const { data } = await api.post<Appointment>("/api/v1/client/appointments", payload);
  return data;
}
