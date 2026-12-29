import { useQuery } from "@tanstack/react-query";
import { apiErrorMessage } from "@/lib/errors";
import { agendaService } from "@/services/agenda.service";

/** Dias com (e sem) horário livre para os serviços escolhidos. */
export function useAvailableDays(
  slug: string | undefined,
  locationId: string | null,
  serviceIds: string[],
) {
  const query = useQuery({
    queryKey: ["public", slug, "available-days", locationId, [...serviceIds].sort()],
    queryFn: () =>
      agendaService.availableDays(slug as string, {
        locationId: locationId as string,
        serviceIds,
      }),
    enabled: Boolean(slug && locationId && serviceIds.length > 0),
  });
  return {
    data: query.data,
    loading: query.isFetching && !query.data,
    error: query.isError
      ? apiErrorMessage(query.error, "Não foi possível ver os dias agora.")
      : null,
    refresh: () => void query.refetch(),
  };
}
