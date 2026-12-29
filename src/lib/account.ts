// Regras e textos da conta do cliente no site. Puro, para os testes (`node --test`).

export const DELETE_CONFIRMATION = "EXCLUIR";

export const isDeletionConfirmed = (typed: string): boolean => typed.trim() === DELETE_CONFIRMATION;

/** Página da conta deste site no portal (nunca a raiz: o cliente não tem o que fazer lá). */
export function accountPageUrl(portalUrl: string, clientId: string): string {
  return `${portalUrl.replace(/\/+$/, "")}/conta/${encodeURIComponent(clientId)}`;
}

export function deletedNotice(accountDeleted: boolean): string {
  return accountDeleted
    ? "Sua conta do MostraAi foi excluída e o login também: esse e-mail e senha não entram mais."
    : "Sua conta do MostraAi foi excluída. Seu e-mail e senha continuam valendo nos outros lugares em que você os usa.";
}
