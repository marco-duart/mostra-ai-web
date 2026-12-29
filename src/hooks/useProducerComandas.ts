import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { comandaService } from "@/services/comanda.service";
import { useProducerReady } from "@/contexts/AuthContext";
import type { ComandaFilter, UUID } from "@/types/producer";

const baseKey = ["producer", "comandas"] as const;

export function useProducerComandasQuery(filter: ComandaFilter) {
  const isAuthenticated = useProducerReady();
  return useQuery({
    queryKey: [...baseKey, "list", filter],
    queryFn: () => comandaService.list(filter),
    enabled: isAuthenticated,
    refetchInterval: filter.status === "OPEN" ? 15_000 : false,
  });
}

export function useProducerComandaQuery(id: UUID | null) {
  const isAuthenticated = useProducerReady();
  return useQuery({
    queryKey: [...baseKey, "detail", id],
    queryFn: () => comandaService.get(id as UUID),
    enabled: isAuthenticated && Boolean(id),
  });
}

export function useProducerComandaReportQuery(range: { from?: string; to?: string }) {
  const isAuthenticated = useProducerReady();
  return useQuery({
    queryKey: [...baseKey, "report", range],
    queryFn: () => comandaService.report(range),
    enabled: isAuthenticated,
  });
}

export function useCloseProducerComandaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, applyServiceFee }: { id: UUID; applyServiceFee: boolean }) =>
      comandaService.close(id, applyServiceFee),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useReopenProducerComandaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: UUID) => comandaService.reopen(id),
    onSettled: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

/** Gera (ou reabre) o Pix da comanda. O código e o QR ficam só na tela que chamou, nunca no cache. */
export function useCreateProducerPixMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, email, payerName }: { id: UUID; email?: string; payerName?: string }) =>
      comandaService.createPix(id, email, payerName),
    // Só a lista/detalhe (selo "Pix aguardando"); o resultado da mutação não vai para o cache de consultas.
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useCancelProducerPixMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: UUID) => comandaService.cancelPix(id),
    onSettled: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

/** Recarrega lista e detalhe das comandas (depois de pago, cancelado ou de um erro que mudou o estado). */
export function useReloadProducerComandas() {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({ queryKey: baseKey }), [qc]);
}
