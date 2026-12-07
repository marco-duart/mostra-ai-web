import { api } from "@/lib/api";
import type { Me } from "@/types/maaxis";

/** `GET /api/v1/me`: a pessoa, as empresas em que ela atua e as em que ela pode ativar o MostraAi. */
export async function getMe(): Promise<Me> {
  const { data } = await api.get<Me>("/api/v1/me");
  return data;
}
