/**
 * Garante uma única execução por vez: chamadas feitas enquanto uma está em andamento recebem a mesma promessa.
 * Usado na renovação do login: duas renovações ao mesmo tempo com o mesmo código derrubam a sessão.
 */
export function singleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let running: Promise<T> | null = null;
  return () => {
    running ??= task().finally(() => {
      running = null;
    });
    return running;
  };
}
