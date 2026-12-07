export interface RecoverDeps {
  /** Renova o acesso (uma renovação por vez). `null` = a sessão acabou. */
  renew(): Promise<string | null>;
  /** A sessão não se recupera: limpar e mandar para o login. */
  onSessionLost(): void;
  /** Conta suspensa ou excluída. */
  onAccountDisabled(): void;
}

/**
 * Um `401` da API: conta desativada não adianta renovar; qualquer outro vira uma renovação.
 * Devolve o novo token para repetir a chamada (uma vez) ou `null` quando não há como seguir.
 */
export async function recoverFromUnauthorized(
  code: string | undefined,
  deps: RecoverDeps,
): Promise<string | null> {
  if (code === "ACCOUNT_DISABLED") {
    deps.onAccountDisabled();
    return null;
  }
  const token = await deps.renew();
  if (token === null) deps.onSessionLost();
  return token;
}
