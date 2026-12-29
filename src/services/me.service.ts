import { DELETE_CONFIRMATION } from "@/lib/account";
import { api } from "@/lib/api";
import { normalizePayments } from "@/lib/pix";
import type { Me } from "@/types/maaxis";

/** `GET /api/v1/me`: a pessoa, as empresas em que ela atua e as em que ela pode ativar o MostraAi. */
export async function getMe(): Promise<Me> {
  const { data } = await api.get<Me>("/api/v1/me");
  if (!Array.isArray(data?.organizations)) return data;
  // F5 (aditivo): `payments` por empresa; servidor antigo não manda e vira `null`.
  return {
    ...data,
    organizations: data.organizations.map((org) => ({
      ...org,
      payments: normalizePayments(org.payments),
    })),
  };
}

/** `DELETE /api/v1/me`: apaga a conta da pessoa no MostraAi. */
export async function deleteMyAccount(): Promise<{ accountDeleted: boolean }> {
  const { data } = await api.delete<{ accountDeleted: boolean }>("/api/v1/me", {
    data: { confirmation: DELETE_CONFIRMATION },
  });
  return data;
}
