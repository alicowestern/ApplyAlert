/**
 * Sign-in state for the whole app.
 *
 * The session token lives in the Android Keystore / iOS Keychain. Opportunities
 * are stored on the phone, so they belong to whoever signed in: they are wiped
 * on sign-out and when a different user signs in, but kept when a session
 * merely expires.
 */

import 'react-native-get-random-values'; // Must load before @noble/hashes
import { Linking } from 'react-native';
import * as Keychain from 'react-native-keychain';
import { createMMKV } from 'react-native-mmkv';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, randomBytes, utf8ToBytes } from '@noble/hashes/utils';
import { create } from 'zustand';
import type { AuthSession, AuthUser, EmailCredentialsDto } from '@applyalert/contracts';
import { defaultApiClient } from '../services/api/ApiClient';
import { opportunityRepository } from '../repository';
import { syncQueue } from '../sync/SyncQueue';
import { syncService } from '../sync/SyncService';
import { queryClient } from '../queryClient';

const KEYCHAIN = { service: 'applyalert-session' };
const OWNER_KEY = 'data-owner-id';
const VERIFIER_KEY = 'linkedin-verifier';
const storage = createMMKV({ id: 'applyalert-auth' });

interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: AuthUser | null;
  /** Shown on the sign-in screen, e.g. after a session expires. */
  notice: string | null;
}

export const useAuthStore = create<AuthState>(() => ({ status: 'loading', user: null, notice: null }));

async function clearLocalData(): Promise<void> {
  syncService.abort();
  syncQueue.clear();
  await opportunityRepository.clear();
  queryClient.clear();
}

async function startSession(session: AuthSession): Promise<void> {
  const owner = storage.getString(OWNER_KEY);
  // With no owner yet, data saved before accounts existed joins this account
  if (owner && owner !== session.user.id) await clearLocalData();
  storage.set(OWNER_KEY, session.user.id);

  await Keychain.setGenericPassword('session', JSON.stringify(session), KEYCHAIN);
  defaultApiClient.setToken(session.token);
  useAuthStore.setState({ status: 'signedIn', user: session.user, notice: null });
}

export async function restoreSession(): Promise<void> {
  try {
    const saved = await Keychain.getGenericPassword(KEYCHAIN);
    if (saved) {
      const session = JSON.parse(saved.password) as AuthSession;
      defaultApiClient.setToken(session.token);
      useAuthStore.setState({ status: 'signedIn', user: session.user });
      return;
    }
  } catch (e) {
    // Keystore entries can become unreadable, e.g. after a device restore
    console.warn('Could not restore session', e);
  }
  useAuthStore.setState({ status: 'signedOut', user: null });
}

export async function signIn(credentials: EmailCredentialsDto): Promise<void> {
  await startSession(await defaultApiClient.login(credentials));
}

export async function signUp(credentials: EmailCredentialsDto): Promise<void> {
  await startSession(await defaultApiClient.register(credentials));
}

export async function signOut(): Promise<void> {
  // Signing out must work offline too; the server session then simply expires
  await defaultApiClient.logout().catch(() => undefined);
  defaultApiClient.setToken(null);
  await Keychain.resetGenericPassword(KEYCHAIN);
  await clearLocalData();
  storage.remove(OWNER_KEY);
  useAuthStore.setState({ status: 'signedOut', user: null, notice: null });
}

/** The server rejected our token. Unsynced data stays for the same user's next sign-in. */
defaultApiClient.onUnauthorized = () => {
  defaultApiClient.setToken(null);
  Keychain.resetGenericPassword(KEYCHAIN).catch(() => undefined);
  useAuthStore.setState({
    status: 'signedOut',
    user: null,
    notice: 'Your session has expired. Please sign in again.',
  });
};

export async function startLinkedInSignIn(): Promise<void> {
  const verifier = bytesToHex(randomBytes(32));
  // Persisted because Android may close the app while the browser is open
  storage.set(VERIFIER_KEY, verifier);
  await Linking.openURL(defaultApiClient.linkedInStartUrl(bytesToHex(sha256(utf8ToBytes(verifier)))));
}

const LINKEDIN_ERRORS: Record<string, string> = {
  cancelled: 'LinkedIn sign-in was cancelled.',
  email_in_use: 'You already have an account with this email. Sign in with your password.',
};

/** Handles applyalert://auth?code=… after LinkedIn. Ignores links we aren't waiting for. */
export async function handleAuthLink(url: string | null | undefined): Promise<void> {
  const verifier = storage.getString(VERIFIER_KEY);
  if (!verifier || !url?.startsWith('applyalert://auth?')) return;
  storage.remove(VERIFIER_KEY);

  const code = /[?&]code=([\w-]+)/.exec(url)?.[1];
  if (!code) {
    const error = /[?&]error=(\w+)/.exec(url)?.[1] ?? '';
    throw new Error(LINKEDIN_ERRORS[error] ?? 'LinkedIn sign-in failed. Please try again.');
  }
  await startSession(await defaultApiClient.exchangeLinkedInCode({ code, verifier }));
}
