import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useProducerReady } from "@/contexts/AuthContext";
import type { InviteDto } from "@/lib/team";
import { producerService } from "@/services/producer.service";
import type { UUID } from "@/types/producer";

export const producerTeamQueryKey = ["producer", "team"] as const;

export function useProducerTeamQuery() {
  const isAuthenticated = useProducerReady();
  return useQuery({
    queryKey: producerTeamQueryKey,
    queryFn: producerService.getTeam,
    enabled: isAuthenticated,
  });
}

export function useInviteTeamMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: InviteDto) => producerService.inviteTeamMember(dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: producerTeamQueryKey }),
  });
}

export function useRemoveTeamMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: UUID) => producerService.removeTeamMember(userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: producerTeamQueryKey }),
  });
}

export function useUpdateTeamMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      ...dto
    }: {
      userId: UUID;
      label?: string;
      serviceFeePercent?: number;
    }) => producerService.updateTeamMember(userId, dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: producerTeamQueryKey }),
  });
}
