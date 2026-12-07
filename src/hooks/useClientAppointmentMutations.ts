import { useMutation } from "@tanstack/react-query";
import { createAppointment } from "@/services/appointment.service";
import type { CreateAppointmentPayload } from "@/types/client";

export function useCreateAppointmentMutation() {
  return useMutation({
    mutationFn: (payload: CreateAppointmentPayload) => createAppointment(payload),
  });
}
