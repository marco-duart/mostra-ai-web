import { apiErrorMessage, apiErrorStatus, parsePlanLimit } from "./errors.ts";
import { normalizeWhatsapp } from "./team.ts";

/**
 * Combina data (AAAA-MM-DD) + horário de slot (HH:mm) num instante ISO, tratando ambos como o mesmo "horário de
 * parede" gravado em UTC: mesma convenção do servidor e dos apps (ver mostra-ai-server/src/public/store.service.ts).
 */
export function combineDateAndSlotToIso(dateParam: string, slotTime: string): string {
  return `${dateParam}T${slotTime}:00.000Z`;
}

/**
 * Observações enviadas ao produtor. Se a conta Maaxis não tem WhatsApp, o número que a pessoa digitou vai junto,
 * para o produtor conseguir falar com ela (o servidor ainda não tem rota para gravar o telefone da conta).
 */
export function buildAppointmentNotes(notes: string, whatsapp: string | null): string | undefined {
  const parts: string[] = [];
  if (whatsapp) parts.push(`WhatsApp para contato: ${whatsapp}`);
  if (notes.trim()) parts.push(notes.trim());
  return parts.length > 0 ? parts.join("\n") : undefined;
}

export type PhoneCheck = { ok: true; whatsapp: string | null } | { ok: false; error: string };

/** A conta já tem WhatsApp? Então nada a pedir. Senão, o número digitado precisa ser válido. */
export function checkContactPhone(
  accountPhone: string | null | undefined,
  typed: string,
): PhoneCheck {
  if (accountPhone && accountPhone.replace(/\D/g, "").length >= 10)
    return { ok: true, whatsapp: null };
  const phone = normalizeWhatsapp(typed);
  if (!phone) {
    return { ok: false, error: "Informe o seu WhatsApp com DDD, por exemplo (62) 99999-9999." };
  }
  return { ok: true, whatsapp: phone };
}

/** Mensagem para o cliente quando o envio do agendamento falha. */
export function appointmentErrorMessage(error: unknown): string {
  if (parsePlanLimit(error))
    return "Este negócio ainda não recebe agendamentos pelo site. Fale direto com ele.";
  if (apiErrorStatus(error) === 409) {
    return "Esse horário acabou de ser ocupado. Escolha outro horário e tente de novo.";
  }
  return apiErrorMessage(error, "Não foi possível enviar o agendamento agora. Tente novamente.");
}
