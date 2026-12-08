import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { producerService } from "@/services/producer.service";
import { useProducerReady } from "@/contexts/AuthContext";
import { producerProductsQueryKey } from "@/hooks/useProducerProducts";
import type { CreateCategoryDto, ReorderCategoriesDto, UUID } from "@/types/producer";

export const producerCategoriesQueryKey = ["producer", "categories"] as const;

export function useProducerCategoriesQuery() {
  const isAuthenticated = useProducerReady();
  return useQuery({
    queryKey: producerCategoriesQueryKey,
    queryFn: producerService.listCategories,
    enabled: isAuthenticated,
  });
}

export function useCreateProducerCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateCategoryDto) => producerService.createCategory(dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: producerCategoriesQueryKey }),
  });
}

export function useReorderProducerCategoriesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: ReorderCategoriesDto) => producerService.reorderCategories(dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: producerCategoriesQueryKey }),
  });
}

export function useArchiveProducerCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: UUID) => producerService.archiveCategory(id),
    // Os produtos da categoria arquivada ficam sem categoria: a lista de produtos também muda.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: producerCategoriesQueryKey });
      qc.invalidateQueries({ queryKey: producerProductsQueryKey });
    },
  });
}
