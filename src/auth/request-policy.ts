/**
 * Quais pedidos à API levam o login e a empresa. A vitrine e a mesa são públicas: nunca mandam
 * `Authorization` nem `X-Org-Id`, e um erro 401 nelas jamais manda a pessoa para a tela de entrada.
 */
export interface RequestPolicy {
  /** Envia `Authorization: Bearer <token>` (e tenta renovar no 401). */
  auth: boolean;
  /** Envia `X-Org-Id` (empresa em uso). */
  org: boolean;
}

const PREFIX = "/api/v1";

function pathOf(url: string | undefined): string {
  if (!url) return "";
  let path = url.split("?")[0];
  // URL absoluta: fica só o caminho.
  path = path.replace(/^https?:\/\/[^/]+/i, "");
  if (path.startsWith(PREFIX)) path = path.slice(PREFIX.length);
  return path.startsWith("/") ? path : `/${path}`;
}

export function requestPolicy(url: string | undefined): RequestPolicy {
  const path = pathOf(url);
  if (path === "/me") return { auth: true, org: false };
  // Cadastrar/ativar o negócio acontece antes de haver empresa em uso.
  if (path === "/producer/organizations" || path.startsWith("/producer/organizations/")) {
    return { auth: true, org: false };
  }
  if (path === "/producer/push-tokens") return { auth: true, org: true };
  if (path === "/producer" || path.startsWith("/producer/")) return { auth: true, org: true };
  // Cliente final (agendamento): só login.
  if (path.startsWith("/client/")) return { auth: true, org: false };
  // Novidades: o servidor exige login (e empresa) só nos placements do produtor, e o web só pede esses.
  if (path === "/novidades" || path.startsWith("/novidades/")) return { auth: true, org: true };
  return { auth: false, org: false };
}
