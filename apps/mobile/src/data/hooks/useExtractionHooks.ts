import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ConfirmExtractionDto } from '@applyalert/contracts';
import { defaultApiClient as api } from '../services/api/ApiClient';
import { opportunityRepository } from '../repository';
import { opportunityKeys } from './queryKeys';

export function useExtraction(extractionId: string | undefined) {
  return useQuery({
    queryKey: ['extractions', extractionId],
    queryFn: async () => {
      if (!extractionId) throw new Error('No extraction ID');
      return api.getExtraction(extractionId);
    },
    enabled: !!extractionId,
    // Poll until the extraction finishes
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return !status || status === 'PENDING' || status === 'PROCESSING' ? 2000 : false;
    },
  });
}

export function useTriggerExtraction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (importId: string) => api.triggerExtraction(importId),
    // A retry reuses the same extraction, so its cached failure must not come back
    onSuccess: (extraction) => {
      queryClient.setQueryData(['extractions', extraction.id], extraction);
    },
  });
}

export function useConfirmExtraction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ extractionId, dto }: { extractionId: string; dto: ConfirmExtractionDto }) => {
      const { opportunity } = await api.confirmExtraction(extractionId, dto);
      // Screens read from local storage, so save it now instead of waiting for a sync
      await opportunityRepository.create(opportunity);
      return opportunity;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: opportunityKeys.all });
    },
  });
}
