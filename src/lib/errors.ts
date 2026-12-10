// Leitura dos erros da API do MostraAi: `{ statusCode, message, code?, feature?, limit?, current? }`.
// Sem dependência de navegador nem de axios: dá para testar com `node --test`.

interface ApiErrorBody {
  message?: string | string[] | { message?: string | string[] };
  code?: string;
  feature?: string;
  limit?: number;
  current?: number;
}

function bodyOf(error: unknown): ApiErrorBody | undefined {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  return data && typeof data === "object" ? (data as ApiErrorBody) : undefined;
}

/** Código de erro do servidor (`UNAUTHENTICATED`, `PLAN_LIMIT`, `ORG_SUSPENDED`...), quando houver. */
export function apiErrorCode(error: unknown): string | undefined {
  const code = bodyOf(error)?.code;
  return typeof code === "string" ? code : undefined;
}

export function apiErrorStatus(error: unknown): number | undefined {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return typeof status === "number" ? status : undefined;
}

/** O pedido nem chegou ao servidor (sem internet, servidor fora do ar, tempo esgotado). */
export function isNetworkError(error: unknown): boolean {
  const e = error as { response?: unknown; request?: unknown } | null;
  return Boolean(e) && e?.response === undefined && e?.request !== undefined;
}

// ---- Limites do plano (`403 PLAN_LIMIT`) -----------------------------------------------------------------

export interface PlanLimitInfo {
  feature: string | null;
  limit: number | null;
  current: number | null;
}

/** Nome de cada função/limite do plano, do jeito que o comerciante fala. */
const FEATURE_NOUN: Record<string, string> = {
  "catalog.max_categories": "categorias",
  "catalog.max_products": "produtos",
  "mostra-ai.max_locations": "locais",
  "mostra-ai.max_tables": "mesas",
  "org.max_members": "pessoas na equipe",
};

const FEATURE_NAME: Record<string, string> = {
  "mostra-ai.comanda": "A comanda digital",
  "mostra-ai.appointments": "A agenda de serviços",
  "mostra-ai.payments": "O recebimento de pagamentos",
  "catalog.stock": "O controle de estoque",
};

/** Dados do `403 PLAN_LIMIT`, ou `null` se o erro é outro. */
export function parsePlanLimit(error: unknown): PlanLimitInfo | null {
  if (apiErrorStatus(error) !== 403 || apiErrorCode(error) !== "PLAN_LIMIT") return null;
  const body = bodyOf(error);
  return {
    feature: typeof body?.feature === "string" ? body.feature : null,
    limit: typeof body?.limit === "number" ? body.limit : null,
    current: typeof body?.current === "number" ? body.current : null,
  };
}

/** Frase para o comerciante: "Você chegou ao limite de 30 produtos do seu plano." */
export function planLimitText(info: PlanLimitInfo): string {
  const noun = info.feature ? FEATURE_NOUN[info.feature] : undefined;
  if (noun && info.limit !== null) {
    return `Você chegou ao limite de ${info.limit} ${noun} do seu plano.`;
  }
  const name = info.feature ? FEATURE_NAME[info.feature] : undefined;
  if (name) return `${name} está disponível só no Suporte Axis.`;
  return "Este recurso está disponível só no Suporte Axis.";
}

// ---- Problemas com a empresa ativa ------------------------------------------------------------------------

/** O que a API disse sobre a empresa em uso (rotas `/producer/*`). */
export type OrgProblem =
  | "suspended" // 423 ORG_SUSPENDED
  | "app-inactive" // 409 APP_NOT_ACTIVE
  | "not-a-member" // 403 NOT_A_MEMBER
  | "org-required"; // 400 ORG_REQUIRED

export function orgProblemFromError(error: unknown): OrgProblem | null {
  const code = apiErrorCode(error);
  const status = apiErrorStatus(error);
  if (code === "ORG_SUSPENDED" && status === 423) return "suspended";
  if (code === "APP_NOT_ACTIVE" && status === 409) return "app-inactive";
  if (code === "NOT_A_MEMBER" && status === 403) return "not-a-member";
  if (code === "ORG_REQUIRED" && status === 400) return "org-required";
  return null;
}

// ---- Mensagens ----------------------------------------------------------------------------------------------

/** Textos fixos para os erros de conta e de empresa (a mensagem do servidor é técnica demais para alguns). */
const CODE_MESSAGES: Record<string, string> = {
  UNAUTHENTICATED: "Sua sessão acabou. Entre de novo para continuar.",
  ACCOUNT_DISABLED:
    "Esta conta está desativada. Fale com o suporte da Maaxis se achar que é um engano.",
  MAAXIS_UNAVAILABLE:
    "Não conseguimos falar com a sua conta Maaxis agora. Tente de novo em instantes.",
  ORG_SUSPENDED: "Conta suspensa. Fale com a M.A. Axis.",
  APP_NOT_ACTIVE: "O MostraAi não está ativo para esta empresa.",
  NOT_A_MEMBER: "Você não faz parte desta empresa.",
  ORG_DOCUMENT_TAKEN: "Já existe uma empresa cadastrada com esse CPF ou CNPJ.",
  ALREADY_MEMBER: "Essa pessoa já faz parte da equipe.",
  VERSION_CONFLICT: "Este item foi alterado em outro lugar. Recarregamos os dados.",
  CATALOG_NOT_MIGRATED: "Seu catálogo está sendo atualizado. Tente novamente em alguns minutos.",
};

/**
 * Mensagens de um `400` de validação, uma por campo com problema. Aceita o formato atual (`message` como lista) e o
 * antigo do servidor (lista dentro de `message.message`), para o site continuar certo enquanto os dois convivem.
 */
export function apiValidationMessages(error: unknown): string[] {
  const message = bodyOf(error)?.message;
  const list =
    message && typeof message === "object" && !Array.isArray(message) ? message.message : message;
  if (typeof list === "string") return [list];
  return Array.isArray(list) ? list : [];
}

export function apiErrorMessage(
  error: unknown,
  fallback = "Não foi possível concluir agora.",
): string {
  const limit = parsePlanLimit(error);
  if (limit) return `${planLimitText(limit)} Fale com a M.A. Axis para liberar mais.`;
  const code = apiErrorCode(error);
  if (code && CODE_MESSAGES[code]) return CODE_MESSAGES[code];
  if (apiErrorStatus(error) === 429) {
    return "Muitas tentativas em pouco tempo. Aguarde um pouco e tente de novo.";
  }
  const message = bodyOf(error)?.message;
  if (typeof message === "string" && message) return message;
  if (Array.isArray(message) && message.length > 0) return message[0];
  if (message && typeof message === "object" && !Array.isArray(message)) {
    const inner = message.message;
    if (typeof inner === "string" && inner) return inner;
    if (Array.isArray(inner) && inner.length > 0) return inner[0];
  }
  if (isNetworkError(error))
    return "Sem conexão com o servidor. Verifique a internet e tente de novo.";
  return fallback;
}
