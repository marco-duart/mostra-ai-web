import { api } from "@/lib/api";
import type { CalendarEntry, CalendarKind, Turn } from "@/lib/agenda-logic";
import type { DayAvailability } from "@/lib/booking-logic";
import type { Appointment as ClientAppointment } from "@/types/client";
import type { UUID } from "@/types/producer";

export type BookingSettings = {
  buffer_minutes: number;
  min_notice_minutes: number;
  max_days_ahead: number;
  slot_step_minutes: number;
};

export type CalendarInput = {
  kind: CalendarKind;
  date: string;
  end_date?: string;
  turns?: Turn[];
  note?: string;
};

export type MyAppointment = ClientAppointment & {
  can_cancel?: boolean;
  store: { id: UUID; slug: string; name: string };
};

export type AvailableDays =
  { mode: "estimate" } | { mode: "slots"; duration_minutes: number; days: DayAvailability[] };

const appointment = (id: UUID) => `/api/v1/producer/appointments/${id}`;
const location = (id: UUID) => `/api/v1/producer/locations/${id}`;

/** Rotas da agenda (ações do produtor, regras e exceções, e a parte do cliente). */
export const agendaService = {
  async complete(id: UUID) {
    await api.post(`${appointment(id)}/complete`, {});
  },
  async cancel(id: UUID, reason?: string) {
    await api.post(`${appointment(id)}/cancel`, reason ? { reason } : {});
  },
  async reschedule(id: UUID, startsAt: string) {
    await api.post(`${appointment(id)}/reschedule`, { starts_at: startsAt });
  },
  async rescheduleSlots(id: UUID, date: string): Promise<string[]> {
    const { data } = await api.get<{ slots: string[] }>(`${appointment(id)}/reschedule-slots`, {
      params: { date },
    });
    return data.slots;
  },
  async getSettings(locationId: UUID) {
    const { data } = await api.get<BookingSettings>(`${location(locationId)}/booking-settings`);
    return data;
  },
  async saveSettings(locationId: UUID, settings: BookingSettings) {
    const { data } = await api.put<BookingSettings>(
      `${location(locationId)}/booking-settings`,
      settings,
    );
    return data;
  },
  async listCalendar(locationId: UUID) {
    const { data } = await api.get<CalendarEntry[]>(`${location(locationId)}/calendar`);
    return data;
  },
  async addCalendar(locationId: UUID, input: CalendarInput) {
    const { turns, ...rest } = input;
    const { data } = await api.post<{ affected_appointments: number }>(
      `${location(locationId)}/calendar`,
      { ...rest, slots: turns?.map((t) => ({ start_time: t.start, end_time: t.end })) },
    );
    return data.affected_appointments;
  },
  async removeCalendar(locationId: UUID, ids: string[]) {
    await Promise.all(ids.map((id) => api.delete(`${location(locationId)}/calendar/${id}`)));
  },

  // ---- cliente ----
  async availableDays(
    slug: string,
    params: { locationId: string; serviceIds: string[]; days?: number },
  ) {
    const { data } = await api.get<AvailableDays>(
      `/api/v1/public/store/${encodeURIComponent(slug)}/availability/days`,
      {
        params: {
          locationId: params.locationId,
          serviceIds: params.serviceIds.join(","),
          days: params.days ?? 31,
        },
      },
    );
    return data;
  },
  async myAppointments() {
    const { data } = await api.get<MyAppointment[]>("/api/v1/client/appointments");
    return data;
  },
  async cancelMine(id: UUID) {
    await api.post(`/api/v1/client/appointments/${id}/cancel`, {});
  },
};
