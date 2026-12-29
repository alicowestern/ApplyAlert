import { useEffect, useState } from 'react';
import type { Extraction } from '@applyalert/contracts';
import { useImport } from './useImportHooks';
import { useExtraction, useTriggerExtraction } from './useExtractionHooks';

export type ImportPhase = 'reading' | 'finding' | 'ready' | 'unreadable' | 'aiFailed' | 'cancelled';

/** Follows an import from reading the source to the AI's result, starting the AI in between. */
export function useImportFlow(importId: string) {
  const source = useImport(importId);
  const trigger = useTriggerExtraction();
  const [extractionId, setExtractionId] = useState<string | undefined>();
  const { data: extraction } = useExtraction(extractionId);
  const { mutate, isIdle } = trigger;
  const status = source.data?.status;

  useEffect(() => {
    if (status !== 'READY_FOR_EXTRACTION' || !isIdle) return;
    mutate(importId, {
      onSuccess: (data) => setExtractionId(data.id),
      onError: (e) => console.warn('Could not start the AI', e),
    });
  }, [status, isIdle, mutate, importId]);

  let phase: ImportPhase = 'finding';
  let message: string | null = null;
  if (source.isError && !source.data) {
    phase = 'aiFailed';
    message = 'Could not reach the server. Check your internet connection.';
  } else if (status === 'FAILED') {
    phase = 'unreadable';
    message = source.data?.errorMessage ?? null;
  } else if (status === 'CANCELLED') {
    phase = 'cancelled';
  } else if (status !== 'READY_FOR_EXTRACTION') {
    phase = 'reading';
  } else if (trigger.isError || extraction?.status === 'FAILED') {
    phase = 'aiFailed';
    message = trigger.error?.message ?? extraction?.errorMessage ?? null;
  } else if (extraction?.status === 'READY_FOR_REVIEW' && extraction.result) {
    phase = 'ready';
  }

  return {
    phase,
    message,
    extraction: extraction as Extraction | undefined,
    /** The content was read fine, so this runs only the AI again. */
    retry: () => {
      if (source.isError) source.refetch();
      setExtractionId(undefined);
      trigger.reset();
    },
  };
}
