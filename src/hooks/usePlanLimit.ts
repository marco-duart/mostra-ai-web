import { useCallback, useState } from "react";
import { parsePlanLimit, type PlanLimitInfo } from "@/lib/errors";

/**
 * Guarda o último `403 PLAN_LIMIT` de uma tela. `handle(erro)` devolve `true` quando o erro era de limite do plano
 * (a tela mostra o `PlanLimitNotice` no lugar do aviso comum); `false` deixa o erro seguir o caminho normal.
 */
export function usePlanLimit() {
  const [limit, setLimit] = useState<PlanLimitInfo | null>(null);
  const handle = useCallback((error: unknown): boolean => {
    const info = parsePlanLimit(error);
    setLimit(info);
    return info !== null;
  }, []);
  const clear = useCallback(() => setLimit(null), []);
  return { limit, handle, clear };
}
