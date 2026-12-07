export interface CallbackDeps {
  /** Troca o código da URL pelos tokens e devolve para onde ir. */
  completeLogin(): Promise<string>;
  /** Carrega quem acabou de entrar (`GET /me`) e libera as rotas protegidas. */
  startSession(): Promise<void>;
}

/**
 * Rota `/auth/callback`. O código de entrada só vale uma vez e o modo estrito do React roda o efeito duas vezes:
 * a mesma promessa atende as duas chamadas. A sessão só é carregada depois de trocar o código, e o destino só é
 * devolvido depois disso, para a rota protegida já encontrar a pessoa logada.
 */
export function createCallbackRunner(deps: CallbackDeps): () => Promise<string> {
  let result: Promise<string> | null = null;
  return () => {
    result ??= (async () => {
      const returnTo = await deps.completeLogin();
      await deps.startSession();
      return returnTo;
    })();
    return result;
  };
}
