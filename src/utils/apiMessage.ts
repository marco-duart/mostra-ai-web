import { apiErrorMessage } from "@/lib/errors";

/** Mensagem do erro da API para mostrar à pessoa (inclui os avisos de plano e de empresa). */
export function parseApiMessage(
  err: unknown,
  fallback = "Não foi possível concluir agora.",
): string {
  return apiErrorMessage(err, fallback);
}
