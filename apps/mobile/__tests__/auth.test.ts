import { Linking } from 'react-native';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import type { AuthSession, Opportunity } from '@applyalert/contracts';
import {
  handleAuthLink,
  restoreSession,
  signIn,
  signOut,
  startSocialSignIn,
  useAuthStore,
} from '../src/data/auth/authStore';
import { ApiClientError, defaultApiClient } from '../src/data/services/api/ApiClient';
import { opportunityRepository } from '../src/data/repository';
import { syncQueue } from '../src/data/sync/SyncQueue';
import { SyncService } from '../src/data/sync/SyncService';

const now = '2026-10-04T00:00:00.000Z';
const opportunity: Opportunity = {
  id: '7f1f1c7e-3c55-4c39-9a1c-0a3c1b8c2f11', title: 'Grant', organization: null, opportunityType: 'GRANT',
  summary: null, location: null, funding: null, applicationUrl: null, status: 'SAVED',
  source: { type: 'MANUAL', url: null, rawText: null, fileName: null, mimeType: null, fileRef: null, importedAt: now },
  deadline: {
    kind: 'DATE_ONLY', originalText: null, localDate: '2030-01-10', localTime: null, timezone: null,
    utcInstant: null, confidence: 1, userConfirmed: true, evidence: null, alternativeCandidates: [],
  },
  createdAt: now, updatedAt: now, appliedAt: null, archivedAt: null,
};
const session = (id: string): AuthSession => ({
  token: `token-${id}`,
  user: { id, email: `${id}@example.test`, displayName: null, hasPassword: true },
});
const login = async (id: string) => {
  jest.spyOn(defaultApiClient, 'login').mockResolvedValue(session(id));
  await signIn({ email: 'x', password: 'y' });
};
const saveUnsynced = async () => {
  await opportunityRepository.create(opportunity);
  syncQueue.enqueue({ type: 'CREATE', opportunityId: opportunity.id, payload: opportunity });
};
const localCount = async () => {
  const result = await opportunityRepository.listAll();
  return result.ok ? result.value.length : -1;
};

beforeEach(async () => {
  jest.restoreAllMocks();
  jest.spyOn(defaultApiClient, 'logout').mockResolvedValue(undefined);
  await signOut();
});

describe('sessions and local data', () => {
  it('keeps data saved before the first sign-in', async () => {
    await saveUnsynced();
    await login('a');
    expect(await localCount()).toBe(1);
    expect(syncQueue.pendingCount()).toBe(1);
  });

  it('wipes data and token on sign-out, even offline', async () => {
    await login('a');
    await saveUnsynced();
    jest.spyOn(defaultApiClient, 'logout').mockRejectedValue(new TypeError('Network request failed'));
    await signOut();
    expect(await localCount()).toBe(0);
    expect(syncQueue.pendingCount()).toBe(0);
    await restoreSession();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('keeps data after expiry for the same user but not for another', async () => {
    await login('a');
    await saveUnsynced();
    defaultApiClient.onUnauthorized?.();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedOut', user: null });
    await login('a');
    expect(await localCount()).toBe(1);

    defaultApiClient.onUnauthorized?.();
    await login('b');
    expect(await localCount()).toBe(0);
    expect(syncQueue.pendingCount()).toBe(0);
  });

  it('restores a saved session', async () => {
    await login('a');
    useAuthStore.setState({ status: 'loading', user: null });
    await restoreSession();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', user: { id: 'a' } });
  });
});

describe('Google and LinkedIn sign-in', () => {
  it('exchanges the code with the verifier matching the challenge, once', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const exchange = jest.spyOn(defaultApiClient, 'exchangeSocialCode').mockResolvedValue(session('social'));

    await handleAuthLink('applyalert://auth?code=unexpected');
    expect(exchange).not.toHaveBeenCalled();

    await startSocialSignIn('google');
    await handleAuthLink('applyalert://auth?code=abc-_1');
    await handleAuthLink('applyalert://auth?code=abc-_1');
    expect(exchange).toHaveBeenCalledTimes(1);
    const { code, verifier } = exchange.mock.calls[0]![0];
    expect(code).toBe('abc-_1');
    expect(open.mock.calls[0]![0]).toContain(`/auth/google/start?challenge=${bytesToHex(sha256(utf8ToBytes(verifier)))}`);
    expect(useAuthStore.getState().user?.id).toBe('social');
  });

  it('explains errors', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await startSocialSignIn('google');
    await expect(handleAuthLink('applyalert://auth?error=email_in_use')).rejects.toThrow(/password/);
  });
});

describe('sync', () => {
  const page = (items: Opportunity[]) => ({ items, nextCursor: null, hasMore: false });

  it('sends the local ID when creating', async () => {
    await saveUnsynced();
    const create = jest.spyOn(defaultApiClient, 'createOpportunity').mockResolvedValue(opportunity);
    await new SyncService().pushOnly();
    expect(create.mock.calls[0]![0].id).toBe(opportunity.id);
    expect(syncQueue.pendingCount()).toBe(0);
  });

  it.each([
    ['offline', new TypeError('Network request failed')],
    ['signed out', new ApiClientError('UNAUTHORIZED', 'x', 401)],
  ])('never drops changes while %s', async (_name, error) => {
    await saveUnsynced();
    jest.spyOn(defaultApiClient, 'createOpportunity').mockRejectedValue(error);
    for (let i = 0; i < 8; i++) await new SyncService().pushOnly();
    expect(syncQueue.pendingCount()).toBe(1);
  });

  it('stores nothing when the user signs out during a sync', async () => {
    const service = new SyncService();
    jest.spyOn(defaultApiClient, 'listOpportunities').mockImplementation(async (query) => {
      if (query?.archived) service.abort();
      return page(query?.archived ? [] : [opportunity]);
    });
    await service.sync();
    expect(await localCount()).toBe(0);
  });

  it('does not bring back an item whose deletion is not sent yet', async () => {
    syncQueue.enqueue({ type: 'DELETE', opportunityId: opportunity.id });
    jest.spyOn(defaultApiClient, 'deleteOpportunity').mockRejectedValue(new TypeError('Network request failed'));
    jest.spyOn(defaultApiClient, 'listOpportunities').mockImplementation(async (q) => page(q?.archived ? [] : [opportunity]));
    await new SyncService().sync();
    expect(await localCount()).toBe(0);
  });
});
