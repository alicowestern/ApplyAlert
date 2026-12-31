import type { Opportunity } from '@applyalert/contracts';
import { updateExtras, useExtrasStore } from '../src/data/extras/extrasStore';
import { tidyPast } from '../src/data/past/tidyPast';
import { opportunityRepository } from '../src/data/repository';
import { asksIfApplied, daysUntilDeleted, isPast } from '../src/domain/past';

jest.mock('../src/data/sync/SyncService', () => ({ syncService: { pushOnly: jest.fn(async () => undefined) } }));

const now = new Date(2026, 11, 20, 12);
const daysAgo = (days: number) => now.getTime() - days * 24 * 60 * 60 * 1000;

function opportunity(n: number, localDate: string | null, extra: Partial<Opportunity> = {}): Opportunity {
  const created = '2026-10-01T00:00:00.000Z';
  return {
    id: `7f1f1c7e-3c55-4c39-9a1c-${String(n).padStart(12, '0')}`, title: `Grant ${n}`, organization: null,
    opportunityType: 'GRANT', summary: null, location: null, funding: null, applicationUrl: null, status: 'SAVED',
    source: { type: 'MANUAL', url: null, rawText: null, fileName: null, mimeType: null, fileRef: null, importedAt: created },
    deadline: {
      kind: localDate ? 'DATE_ONLY' : 'NONE_STATED', originalText: null, localDate, localTime: null, timezone: null,
      utcInstant: null, confidence: 1, userConfirmed: true, evidence: null, alternativeCandidates: [],
    },
    createdAt: created, updatedAt: created, appliedAt: null, archivedAt: null, ...extra,
  };
}

describe('past opportunities', () => {
  it('asks for a week, then only lists it', () => {
    const passed = opportunity(1, '2026-12-19');
    expect(asksIfApplied(passed, undefined, now)).toBe(true);
    expect(asksIfApplied(passed, daysAgo(6), now)).toBe(true);
    expect(asksIfApplied(passed, daysAgo(7), now)).toBe(false);
    expect(isPast(passed, now)).toBe(true);
    expect(asksIfApplied({ ...passed, status: 'SKIPPED' }, undefined, now)).toBe(false);
  });

  it('is not past on the last day, or once applied or archived', () => {
    expect(isPast(opportunity(1, '2026-12-20'), now)).toBe(false);
    expect(isPast(opportunity(1, '2026-12-01', { status: 'APPLIED' }), now)).toBe(false);
    expect(isPast(opportunity(1, '2026-12-01', { status: 'ARCHIVED' }), now)).toBe(false);
  });

  it('counts down from when it was first seen, not from the deadline', () => {
    const old = opportunity(1, '2025-01-01');
    expect(daysUntilDeleted(old, undefined, now)).toBe(30);
    expect(daysUntilDeleted(old, daysAgo(29), now)).toBe(1);
    expect(daysUntilDeleted(old, daysAgo(40), now)).toBe(0);
    expect(daysUntilDeleted(opportunity(1, null, { status: 'SKIPPED' }), daysAgo(40), now)).toBeNull();
  });

  it('deletes only what passed 30 days ago and was not applied to, kept or extended', async () => {
    const items = {
      gone: opportunity(1, '2026-11-01'),
      skipped: opportunity(2, '2026-11-01', { status: 'SKIPPED' }),
      recent: opportunity(3, '2026-12-10'),
      firstSeen: opportunity(4, '2025-01-01'),
      applied: opportunity(5, '2026-11-01', { status: 'APPLIED' }),
      kept: opportunity(6, '2026-11-01', { status: 'ARCHIVED' }),
      extended: opportunity(7, '2027-02-01'),
      noDate: opportunity(8, null),
    };
    for (const item of Object.values(items)) await opportunityRepository.create(item);
    for (const item of [items.gone, items.skipped, items.applied, items.kept, items.extended, items.noDate]) {
      updateExtras(item.id, { pastSince: daysAgo(31) });
    }
    updateExtras(items.recent.id, { pastSince: daysAgo(10) });

    await tidyPast(now);

    const left = await opportunityRepository.listAll();
    expect(left.ok && left.value.map((o) => o.title).sort()).toEqual(['Grant 3', 'Grant 4', 'Grant 5', 'Grant 6', 'Grant 7', 'Grant 8']);
    const { extras } = useExtrasStore.getState();
    expect(extras[items.firstSeen.id]?.pastSince).toBe(now.getTime());
    expect(extras[items.extended.id]?.pastSince).toBeUndefined();
  });
});
