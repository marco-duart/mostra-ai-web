/** Caminhos que nunca servem de destino depois do login (evitam laço de redirecionamento). */
const BLOCKED = ["/auth/callback", "/entrar"];

/**
 * Só aceita caminhos internos do próprio site. Qualquer outra coisa (endereço de outro site, `//`, barra invertida)
 * vira `/`, para o "voltar para onde eu estava" nunca levar a pessoa para fora.
 */
export function safeReturnTo(value: unknown, fallback = "/"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (
    BLOCKED.some(
      (path) => value === path || value.startsWith(`${path}?`) || value.startsWith(`${path}/`),
    )
  ) {
    return fallback;
  }
  return value;
}
