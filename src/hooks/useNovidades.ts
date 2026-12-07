import { useQuery } from "@tanstack/react-query";
import { useProducerReady } from "@/contexts/AuthContext";
import { NOVIDADES_STALE_TIME_MS } from "@/lib/novidades";
import { novidadesService, type ProducerWebPlacement } from "@/services/novidades.service";

export function useNovidadesQuery(placement: ProducerWebPlacement) {
  const isAuthenticated = useProducerReady();
  return useQuery({
    queryKey: ["novidades", placement],
    queryFn: () => novidadesService.list(placement),
    enabled: isAuthenticated,
    staleTime: NOVIDADES_STALE_TIME_MS,
  });
}
