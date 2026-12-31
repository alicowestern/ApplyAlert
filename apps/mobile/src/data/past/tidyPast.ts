import { daysUntilDeleted, isPast } from '../../domain/past';
import { updateExtras, useExtrasStore } from '../extras/extrasStore';
import { opportunityRepository } from '../repository';
import { opportunityService } from '../services/OpportunityService';

/**
 * Notes which opportunities have passed and deletes those that passed long ago.
 * Only run this right after a sync, so a deadline that was extended on another
 * phone is known here first.
 */
export async function tidyPast(now: Date = new Date()): Promise<void> {
  const stored = await opportunityRepository.listAll();
  if (!stored.ok) return;
  for (const opportunity of stored.value) {
    const pastSince = useExtrasStore.getState().extras[opportunity.id]?.pastSince;
    if (!isPast(opportunity, now)) {
      if (pastSince !== undefined) updateExtras(opportunity.id, { pastSince: undefined });
    } else if (pastSince === undefined) {
      updateExtras(opportunity.id, { pastSince: now.getTime() });
    } else if (daysUntilDeleted(opportunity, pastSince, now) === 0) {
      await opportunityService.deleteOpportunity(opportunity.id);
    }
  }
}
