import { parseServiceFee } from "../utils/serviceFee.ts";

/** Corpo de `POST /producer/team/invitations` (`InviteTeamMemberDto`). */
export interface InviteDto {
  email?: string;
  phone?: string;
  label: string;
  serviceFeePercent?: number;
}

export interface InviteForm {
  email: string;
  phone: string;
  label: string;
  /** Texto digitado; vazio = definir depois. */
  serviceFee: string;
}

export type InviteValidation = { ok: true; dto: InviteDto } | { ok: false; error: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** WhatsApp só com dígitos, com o 55 do Brasil na frente; `null` se não parece um número válido. */
export function normalizeWhatsapp(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  return null;
}

/**
 * Confere o formulário de convite (e-mail OU WhatsApp, função, taxa opcional) e monta o corpo da chamada.
 * A taxa pode ficar para depois, mas enquanto não existir a pessoa não abre comanda.
 */
export function validateInvite(form: InviteForm): InviteValidation {
  const email = form.email.trim();
  const phoneText = form.phone.trim();
  const label = form.label.trim();

  if (!email && !phoneText)
    return { ok: false, error: "Informe o e-mail ou o WhatsApp da pessoa." };
  if (email && !EMAIL.test(email)) return { ok: false, error: "Esse e-mail não parece certo." };
  const phone = phoneText ? normalizeWhatsapp(phoneText) : null;
  if (phoneText && !phone) {
    return { ok: false, error: "Informe o WhatsApp com DDD, por exemplo (62) 99999-9999." };
  }
  if (!label) return { ok: false, error: "Diga a função da pessoa, por exemplo Garçom." };
  if (label.length > 60) return { ok: false, error: "A função pode ter no máximo 60 letras." };

  let serviceFeePercent: number | undefined;
  if (form.serviceFee.trim()) {
    const fee = parseServiceFee(form.serviceFee);
    if (fee.error !== null) return { ok: false, error: fee.error };
    serviceFeePercent = fee.value;
  }

  return {
    ok: true,
    dto: {
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      label,
      ...(serviceFeePercent !== undefined ? { serviceFeePercent } : {}),
    },
  };
}

/** Link `wa.me` já com a mensagem do convite, para mandar pelo WhatsApp da pessoa convidada. */
export function inviteWhatsappHref(phone: string, inviteUrl: string, businessName: string): string {
  const digits = phone.replace(/\D/g, "");
  const text = `Olá! ${businessName} convidou você para a equipe no MostraAi. Aceite por aqui: ${inviteUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
