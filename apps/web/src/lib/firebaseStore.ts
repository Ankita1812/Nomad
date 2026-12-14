import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  Friendship,
  ImportJob,
  TravelChallenge,
  TravelDataset,
} from '@nomad/core';
import { getFirebaseDb } from '@/lib/firebase';
import type { AuthProviderType } from '@/lib/auth';
import type {
  ExplorerPublicSummary,
  StoredSocialConnection,
  SuggestedExplorer,
} from '@/lib/socialRegistry';

export interface PersistedUniversePayload {
  dataset: TravelDataset;
  importJobs: ImportJob[];
  friendships: Friendship[];
  challenges: TravelChallenge[];
  hasVisitedBefore: boolean;
}

export interface FirebaseUserDoc {
  userId: string;
  email: string;
  travelerName: string;
  publicHandle: string;
  authProvider: AuthProviderType;
  homeCityId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Recursively removes `undefined` fields so Firestore `setDoc` / `updateDoc`
 * never throws on optional TypeScript properties.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function isUsernameAvailableInFirestore(handle: string): Promise<boolean | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const clean = handle.trim().toLowerCase().replace(/^@+/, '');
  if (!clean) return false;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    return !snap.exists();
  } catch {
    return null;
  }
}

export async function getFirebaseUserDoc(uid: string): Promise<FirebaseUserDoc | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as FirebaseUserDoc) : null;
  } catch {
    return null;
  }
}

export async function claimUsernameAndCreateUserDocs(params: {
  uid: string;
  email: string;
  travelerName: string;
  handle: string;
  homeCityId?: string;
  authProvider: AuthProviderType;
  universe: PersistedUniversePayload;
  explorerSummary: ExplorerPublicSummary;
}): Promise<{ ok: boolean; error?: string }> {
  const db = getFirebaseDb();
  if (!db) return { ok: false, error: 'Firebase Firestore is not configured.' };

  const cleanHandle = params.handle.trim().toLowerCase().replace(/^@+/, '');
  const now = new Date().toISOString();

  try {
    await runTransaction(db, async (tx) => {
      const usernameRef = doc(db, 'usernames', cleanHandle);
      const usernameSnap = await tx.get(usernameRef);
      if (usernameSnap.exists() && usernameSnap.data().userId !== params.uid) {
        throw new Error(`HANDLE_TAKEN:${cleanHandle}`);
      }

      tx.set(
        usernameRef,
        stripUndefinedDeep({
          userId: params.uid,
          handle: cleanHandle,
          displayName: params.travelerName,
          updatedAt: now,
        })
      );

      tx.set(
        doc(db, 'users', params.uid),
        stripUndefinedDeep({
          userId: params.uid,
          email: params.email.toLowerCase(),
          travelerName: params.travelerName,
          publicHandle: cleanHandle,
          authProvider: params.authProvider,
          homeCityId: params.homeCityId,
          createdAt: now,
          updatedAt: now,
        })
      );

      tx.set(
        doc(db, 'users', params.uid, 'private', 'universe'),
        stripUndefinedDeep({
          userId: params.uid,
          dataset: params.universe.dataset,
          importJobs: params.universe.importJobs,
          challenges: params.universe.challenges,
          hasVisitedBefore: params.universe.hasVisitedBefore,
          updatedAt: now,
        })
      );

      const safeSummary: ExplorerPublicSummary = {
        ...params.explorerSummary,
        userId: params.uid,
        handle: cleanHandle,
        avatarUrl:
          params.explorerSummary.avatarUrl && params.explorerSummary.avatarUrl.length <= 2048
            ? params.explorerSummary.avatarUrl
            : undefined,
        timeline:
          params.explorerSummary.visibility === 'private' ? [] : params.explorerSummary.timeline,
      };
      tx.set(
        doc(db, 'explorers', cleanHandle),
        stripUndefinedDeep({
          ...safeSummary,
          updatedAt: now,
        })
      );
    });

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('HANDLE_TAKEN:')) {
      return {
        ok: false,
        error: `Username "@${cleanHandle}" is already taken. Please choose another.`,
      };
    }
    return {
      ok: false,
      error: msg || 'Unable to save your profile to Firestore.',
    };
  }
}

export async function loadUserUniverseFromFirestore(
  uid: string
): Promise<PersistedUniversePayload | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'universe'));
    if (!snap.exists()) return null;
    const data = snap.data() as PersistedUniversePayload;
    if (!data?.dataset) return null;
    return {
      dataset: data.dataset,
      importJobs: data.importJobs ?? [],
      friendships: data.friendships ?? [],
      challenges: data.challenges ?? [],
      hasVisitedBefore: Boolean(data.hasVisitedBefore),
    };
  } catch {
    return null;
  }
}

export async function saveUserUniverseToFirestore(
  uid: string,
  universe: PersistedUniversePayload,
  explorerSummary: ExplorerPublicSummary
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const now = new Date().toISOString();
  const cleanHandle = explorerSummary.handle.trim().toLowerCase().replace(/^@+/, '');

  await setDoc(
    doc(db, 'users', uid, 'private', 'universe'),
    stripUndefinedDeep({
      userId: uid,
      dataset: universe.dataset,
      importJobs: universe.importJobs,
      challenges: universe.challenges,
      hasVisitedBefore: universe.hasVisitedBefore,
      updatedAt: now,
    })
  );

  if (cleanHandle) {
    const safeSummary: ExplorerPublicSummary = {
      ...explorerSummary,
      userId: uid,
      handle: cleanHandle,
      avatarUrl:
        explorerSummary.avatarUrl && explorerSummary.avatarUrl.length <= 2048
          ? explorerSummary.avatarUrl
          : undefined,
      timeline: explorerSummary.visibility === 'private' ? [] : explorerSummary.timeline,
    };
    await setDoc(
      doc(db, 'explorers', cleanHandle),
      stripUndefinedDeep({
        ...safeSummary,
        updatedAt: now,
      }),
      { merge: true }
    );
  }
}

export async function updateUsernameInFirestore(params: {
  uid: string;
  oldHandle: string;
  newHandle: string;
  travelerName: string;
  explorerSummary: ExplorerPublicSummary;
}): Promise<{ ok: boolean; error?: string }> {
  const db = getFirebaseDb();
  if (!db) return { ok: true };

  const cleanOld = params.oldHandle.trim().toLowerCase().replace(/^@+/, '');
  const cleanNew = params.newHandle.trim().toLowerCase().replace(/^@+/, '');
  const now = new Date().toISOString();

  try {
    await runTransaction(db, async (tx) => {
      if (cleanNew !== cleanOld) {
        const nextUserRef = doc(db, 'usernames', cleanNew);
        const nextSnap = await tx.get(nextUserRef);
        if (nextSnap.exists() && nextSnap.data().userId !== params.uid) {
          throw new Error(`HANDLE_TAKEN:${cleanNew}`);
        }
        tx.set(
          nextUserRef,
          stripUndefinedDeep({
            userId: params.uid,
            handle: cleanNew,
            displayName: params.travelerName,
            updatedAt: now,
          })
        );
        if (cleanOld) {
          tx.delete(doc(db, 'usernames', cleanOld));
          tx.delete(doc(db, 'explorers', cleanOld));
        }
      } else {
        tx.set(
          doc(db, 'usernames', cleanNew),
          stripUndefinedDeep({
            userId: params.uid,
            handle: cleanNew,
            displayName: params.travelerName,
            updatedAt: now,
          }),
          { merge: true }
        );
      }

      tx.set(
        doc(db, 'users', params.uid),
        stripUndefinedDeep({
          travelerName: params.travelerName,
          publicHandle: cleanNew,
          updatedAt: now,
        }),
        { merge: true }
      );

      const safeSummary: ExplorerPublicSummary = {
        ...params.explorerSummary,
        userId: params.uid,
        handle: cleanNew,
        avatarUrl:
          params.explorerSummary.avatarUrl && params.explorerSummary.avatarUrl.length <= 2048
            ? params.explorerSummary.avatarUrl
            : undefined,
        timeline:
          params.explorerSummary.visibility === 'private' ? [] : params.explorerSummary.timeline,
      };
      tx.set(
        doc(db, 'explorers', cleanNew),
        stripUndefinedDeep({
          ...safeSummary,
          updatedAt: now,
        })
      );
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('HANDLE_TAKEN:')) {
      return { ok: false, error: `Username "@${cleanNew}" is already taken.` };
    }
    return { ok: false, error: msg || 'Failed to update username.' };
  }
}

export async function fetchExplorerSummaryFromFirestore(
  handle: string
): Promise<ExplorerPublicSummary | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const clean = handle.trim().toLowerCase().replace(/^@+/, '');
  if (!clean) return null;
  try {
    const snap = await getDoc(doc(db, 'explorers', clean));
    return snap.exists() ? (snap.data() as ExplorerPublicSummary) : null;
  } catch {
    return null;
  }
}

export async function searchExplorersInFirestore(
  rawQuery: string,
  excludeHandle?: string
): Promise<SuggestedExplorer[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const qText = rawQuery.trim().toLowerCase().replace(/^@+/, '');
  const exclude = (excludeHandle ?? '').trim().toLowerCase().replace(/^@+/, '');

  try {
    const snap = await getDocs(
      query(
        collection(db, 'explorers'),
        where('visibility', 'in', ['public', 'friends']),
        limit(60)
      )
    );
    const results: SuggestedExplorer[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as ExplorerPublicSummary;
      const handleLower = data.handle.toLowerCase();
      if (exclude && handleLower === exclude) return;
      if (
        !qText ||
        handleLower.includes(qText) ||
        data.displayName.toLowerCase().includes(qText)
      ) {
        results.push({
          handle: data.handle,
          displayName: data.displayName,
          bio: data.bio,
          personality: data.personality,
          isRealAccount: true,
          stats: data.stats,
        });
      }
    });
    return results.slice(0, 12);
  } catch {
    return [];
  }
}

export async function sendFriendInviteInFirestore(params: {
  requesterUserId: string;
  requesterHandle: string;
  requesterName: string;
  targetHandleOrName: string;
}): Promise<{ ok: boolean; connection?: StoredSocialConnection; error?: string }> {
  const db = getFirebaseDb();
  if (!db) return { ok: false, error: 'Firestore unavailable.' };

  const clean = params.targetHandleOrName.trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return { ok: false, error: 'Enter a username to invite.' };

  try {
    // Look up addressee in usernames collection first
    const userSnap = await getDoc(doc(db, 'usernames', clean));
    let addresseeUserId = userSnap.exists() ? String(userSnap.data().userId) : '';
    let addresseeHandle = userSnap.exists() ? String(userSnap.data().handle) : clean;
    let addresseeName = userSnap.exists() ? String(userSnap.data().displayName ?? clean) : clean;

    if (!addresseeUserId) {
      // Fallback: match by displayName in explorers
      const exSnap = await getDocs(query(collection(db, 'explorers'), limit(60)));
      exSnap.forEach((d) => {
        const data = d.data() as ExplorerPublicSummary;
        if (data.displayName.toLowerCase() === clean) {
          addresseeUserId = data.userId;
          addresseeHandle = data.handle;
          addresseeName = data.displayName;
        }
      });
    }

    if (!addresseeUserId) {
      return { ok: false, error: `No NOMAD explorer found for "@${clean}".` };
    }
    if (addresseeUserId === params.requesterUserId) {
      return { ok: false, error: 'You cannot send a friend invite to yourself.' };
    }

    const reqId = `freq-${[params.requesterUserId, addresseeUserId].sort().join('_')}`;
    const existingSnap = await getDoc(doc(db, 'friendRequests', reqId));
    if (existingSnap.exists()) {
      const existing = existingSnap.data() as StoredSocialConnection;
      if (existing.status !== 'declined') {
        return { ok: true, connection: existing };
      }
    }

    const now = new Date().toISOString();
    const created: StoredSocialConnection = {
      id: reqId,
      requesterUserId: params.requesterUserId,
      requesterHandle: params.requesterHandle.toLowerCase(),
      requesterName: params.requesterName,
      addresseeUserId,
      addresseeHandle: addresseeHandle.toLowerCase(),
      addresseeName,
      status: 'pending',
      createdAt: now,
    };

    await setDoc(doc(db, 'friendRequests', reqId), {
      requesterUserId: created.requesterUserId,
      requesterHandle: created.requesterHandle,
      requesterName: created.requesterName,
      addresseeUserId: created.addresseeUserId,
      addresseeHandle: created.addresseeHandle,
      addresseeName: created.addresseeName,
      status: created.status,
      createdAt: created.createdAt,
      updatedAt: now,
    });

    return { ok: true, connection: created };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to send invite.',
    };
  }
}

export async function fetchFriendRequestsFromFirestore(uid: string): Promise<{
  incoming: StoredSocialConnection[];
  outgoing: StoredSocialConnection[];
  accepted: StoredSocialConnection[];
}> {
  const db = getFirebaseDb();
  if (!db) return { incoming: [], outgoing: [], accepted: [] };

  try {
    const [outSnap, inSnap] = await Promise.all([
      getDocs(query(collection(db, 'friendRequests'), where('requesterUserId', '==', uid))),
      getDocs(query(collection(db, 'friendRequests'), where('addresseeUserId', '==', uid))),
    ]);

    const seen = new Map<string, StoredSocialConnection>();
    outSnap.forEach((d) =>
      seen.set(d.id, { ...(d.data() as Omit<StoredSocialConnection, 'id'>), id: d.id })
    );
    inSnap.forEach((d) =>
      seen.set(d.id, { ...(d.data() as Omit<StoredSocialConnection, 'id'>), id: d.id })
    );

    const incoming: StoredSocialConnection[] = [];
    const outgoing: StoredSocialConnection[] = [];
    const accepted: StoredSocialConnection[] = [];

    for (const conn of seen.values()) {
      if (conn.status === 'accepted') {
        accepted.push(conn);
      } else if (conn.status === 'pending') {
        if (conn.addresseeUserId === uid) incoming.push(conn);
        else if (conn.requesterUserId === uid) outgoing.push(conn);
      }
    }

    return { incoming, outgoing, accepted };
  } catch {
    return { incoming: [], outgoing: [], accepted: [] };
  }
}

export async function respondFriendInviteInFirestore(
  requestId: string,
  decision: 'accepted' | 'declined'
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await updateDoc(doc(db, 'friendRequests', requestId), {
    status: decision,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteUserAccountDataInFirestore(
  uid: string,
  handle?: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const cleanHandle = (handle ?? '').trim().toLowerCase().replace(/^@+/, '');
  await Promise.allSettled([
    deleteDoc(doc(db, 'users', uid, 'private', 'universe')),
    deleteDoc(doc(db, 'users', uid)),
    ...(cleanHandle
      ? [
          deleteDoc(doc(db, 'usernames', cleanHandle)),
          deleteDoc(doc(db, 'explorers', cleanHandle)),
        ]
      : []),
  ]);
}
