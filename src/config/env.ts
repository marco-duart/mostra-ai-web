/** Variáveis do login único Maaxis (ver `.env.example`). Lidas só quando precisam, para a vitrine pública nunca quebrar. */
function read(key: string): string | undefined {
  const value = (import.meta.env as Record<string, string | undefined>)[key];
  return value && value.trim() ? value.trim() : undefined;
}

function need(key: string): string {
  const value = read(key);
  if (!value) {
    throw new Error(
      `Variável de ambiente "${key}" não definida. Copie ".env.example" para ".env" e preencha "${key}".`,
    );
  }
  return value;
}

export const maaxisEnv = {
  /** Endereço do login (emissor), ex.: `http://localhost:3030/oidc`. */
  issuer: () => need("VITE_MAAXIS_ISSUER"),
  /** Identificação deste site no login. */
  clientId: () => need("VITE_MAAXIS_CLIENT_ID"),
  /** Portal "Minha conta Maaxis"; `null` quando não configurado. */
  portalUrl: (): string | null => read("VITE_MAAXIS_PORTAL_URL")?.replace(/\/+$/, "") ?? null,
};
