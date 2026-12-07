import { api } from "@/lib/api";

export interface CreateBusinessDto {
  name: string;
  whatsapp: string;
  city?: string;
  document?: string;
  documentType?: "CPF" | "CNPJ";
}

/** Resposta mínima de cadastrar/ativar: a loja, com a empresa (`organization.id` vai no `X-Org-Id`). */
export interface BusinessStore {
  id: string;
  slug: string;
  organization?: { id: string };
}

export const organizationService = {
  /** Cadastra o negócio: cria a empresa na conta Maaxis (a pessoa vira dona) e a loja. */
  async create(dto: CreateBusinessDto): Promise<BusinessStore> {
    const { data } = await api.post<BusinessStore>("/api/v1/producer/organizations", dto);
    return data;
  },
  /** Ativa o MostraAi numa empresa que a pessoa já tem na conta Maaxis. */
  async activate(orgId: string): Promise<BusinessStore> {
    const { data } = await api.post<BusinessStore>(
      `/api/v1/producer/organizations/${encodeURIComponent(orgId)}/activate`,
    );
    return data;
  },
};
