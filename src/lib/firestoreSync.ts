import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { DailyStorageState, StreakInfo } from '../types';
import { getFirestoreDb } from './firebase';
import { getDefaultState, normalizeDailyState } from './storage';
import { computeStreaks } from './streaks';

export interface UserProfileSummary {
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface FirestoreWorkspaceDoc extends DailyStorageState {
  streaks: StreakInfo;
  profile?: UserProfileSummary;
  updatedAt?: unknown;
}

/**
 * Recursively strips `undefined` properties, non-finite numbers, and invalid
 * Firestore map keys (`""` or `__*__`) from plain objects and arrays.
 */
export function stripUndefined<T>(value: T): T {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return undefined as unknown as T;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => stripUndefined(item))
      .filter((item) => item !== undefined) as unknown as T;
  }
  if (
    value !== null &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '' || /^__.*__$/.test(k)) continue;
      if (v !== undefined) {
        const cleaned = stripUndefined(v);
        if (cleaned !== undefined) {
          out[k] = cleaned;
        }
      }
    }
    return out as T;
  }
  return value;
}

export function buildWorkspacePayload(
  state: DailyStorageState,
  streaks: StreakInfo,
  profile?: UserProfileSummary
): Record<string, unknown> {
  const sanitizedState = stripUndefined(state);
  const sanitizedStreaks = stripUndefined(streaks);
  const payload: Record<string, unknown> = {
    ...sanitizedState,
    streaks: sanitizedStreaks,
    updatedAt: serverTimestamp(),
  };
  if (profile) {
    payload.profile = stripUndefined(profile);
  }
  return payload;
}

export async function saveUserWorkspace(
  uid: string,
  state: DailyStorageState,
  streaks: StreakInfo,
  profile?: UserProfileSummary
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;
  const userRef = doc(db, 'users', uid);
  const payload = buildWorkspacePayload(state, streaks, profile);
  await setDoc(userRef, payload);
}

export function subscribeUserWorkspace(
  uid: string,
  profile: UserProfileSummary,
  callbacks: {
    onData: (state: DailyStorageState) => void;
    onError: (error: Error) => void;
    shouldIgnoreSnapshot?: () => boolean;
  }
): Unsubscribe {
  const db = getFirestoreDb();
  if (!db) {
    callbacks.onError(new Error('Firestore is not configured.'));
    return () => {};
  }

  const userRef = doc(db, 'users', uid);
  let initializedMissingDoc = false;

  return onSnapshot(
    userRef,
    (snapshot) => {
      // Skip local optimistic writes or echoes while a local save is in flight
      if (snapshot.metadata.hasPendingWrites || callbacks.shouldIgnoreSnapshot?.()) {
        return;
      }

      if (!snapshot.exists()) {
        // Wait for server confirmation before creating a brand-new workspace,
        // so an empty offline cache never overwrites existing cloud data.
        if (snapshot.metadata.fromCache) {
          return;
        }
        if (!initializedMissingDoc) {
          initializedMissingDoc = true;
          const fresh = getDefaultState();
          const freshStreaks = computeStreaks(
            fresh.history,
            fresh.todayTasks,
            fresh.settings.minTasksForStreak
          );
          callbacks.onData(fresh);
          void saveUserWorkspace(uid, fresh, freshStreaks, profile).catch((err) => {
            callbacks.onError(err instanceof Error ? err : new Error('Failed to initialize workspace.'));
          });
        }
        return;
      }

      const raw = snapshot.data() as Partial<FirestoreWorkspaceDoc>;
      callbacks.onData(normalizeDailyState(raw));
    },
    (error) => {
      callbacks.onError(error instanceof Error ? error : new Error('Firestore sync failed.'));
    }
  );
}
