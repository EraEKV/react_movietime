import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore'
import type {
  FriendInvite,
  FriendRequest,
  Friendship,
  PersonCard,
  Presence,
} from '../types/friends'
import { parseAvatar } from '../utils/avatar'
import { newFeedToken } from '../utils/calendarFeed'
import { closenessOf, pairId } from '../utils/friends'
import { normalizeEmail } from '../utils/sharing'
import { db } from './firestore'
import { addFriendNotice } from './notificationsService'

// Friends (docs/DATA_MODEL.md, "Friends"). No server: every step is a batch the rules can
// check by themselves, because the other person's consent is always a document written before.

const friendshipsCol = collection(db, 'friendships')
const requestsCol = collection(db, 'friendRequests')
const invitesCol = collection(db, 'friendInvites')
const friendshipRef = (a: string, b: string) => doc(friendshipsCol, pairId(a, b))

/** Who acts: the signed-in user with a verified email. */
export interface Me {
  uid: string
  name: string
  email: string
}

const toIso = (value: unknown): string =>
  value instanceof Timestamp ? value.toDate().toISOString() : new Date().toISOString()
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
const ESTIMATE = { serverTimestamps: 'estimate' } as const

function toRequest(id: string, data: DocumentData): FriendRequest {
  return {
    id,
    fromUid: String(data.fromUid ?? ''),
    fromName: String(data.fromName ?? ''),
    fromEmail: String(data.fromEmail ?? ''),
    toEmail: String(data.toEmail ?? ''),
    toUid: String(data.toUid ?? ''),
    toName: String(data.toName ?? ''),
    createdAt: toIso(data.createdAt),
  }
}

export function watchFriendships(
  uid: string,
  onData: (items: Friendship[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(friendshipsCol, where('uids', 'array-contains', uid)),
    (snapshot) =>
      onData(
        snapshot.docs.flatMap((d) => {
          const data = d.data(ESTIMATE)
          const other = strings(data.uids).find((id) => id !== uid)
          if (!other) return []
          return [
            {
              id: d.id,
              uid: other,
              closeness: closenessOf(strings(data.close), uid, other),
              createdAt: toIso(data.createdAt),
            },
          ]
        }),
      ),
    onError,
  )
}

/** Requests in one direction, newest first (sorted here, so no composite index is needed). */
export function watchRequests(
  side: { fromUid: string } | { toEmail: string } | { toUid: string },
  onData: (items: FriendRequest[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const filter =
    'fromUid' in side
      ? where('fromUid', '==', side.fromUid)
      : 'toUid' in side
        ? where('toUid', '==', side.toUid)
        : where('toEmail', '==', normalizeEmail(side.toEmail))
  return onSnapshot(
    query(requestsCol, filter),
    (snapshot) =>
      onData(
        snapshot.docs
          .map((d) => toRequest(d.id, d.data(ESTIMATE)))
          .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)),
      ),
    onError,
  )
}

/** A friend's (or a requester's) name and picture; null while they have none. */
export function watchPerson(
  uid: string,
  onData: (card: PersonCard | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'people', uid),
    (snapshot) => {
      const data = snapshot.data()
      onData(
        data
          ? {
              name: String(data.name ?? ''),
              photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
              avatar: parseAvatar(data.avatar),
            }
          : null,
      )
    },
    onError,
  )
}

export function watchPresence(
  uid: string,
  onData: (presence: Presence | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'presence', uid),
    (snapshot) => {
      const data = snapshot.data()
      onData(
        data && data.seenAt instanceof Timestamp
          ? { active: data.active === true, seenAt: data.seenAt.toMillis() }
          : null,
      )
    },
    onError,
  )
}

/** "I'm here" (repeated while the app is on screen) or "I left". */
export const beat = (uid: string, active: boolean): Promise<void> =>
  setDoc(doc(db, 'presence', uid), { active, seenAt: serverTimestamp() })

/** A request to an email. Nothing tells whether it has an account: the request waits for it. */
export async function sendRequest(me: Me, rawEmail: string): Promise<void> {
  const toEmail = normalizeEmail(rawEmail)
  const batch = writeBatch(db)
  batch.set(doc(requestsCol, `${me.uid}_${toEmail}`), {
    fromUid: me.uid,
    fromName: me.name.slice(0, 80),
    fromEmail: normalizeEmail(me.email),
    toEmail,
    createdAt: serverTimestamp(),
  })
  addFriendNotice(batch, { event: 'request', toEmail, fromUid: me.uid, fromName: me.name })
  await batch.commit()
}

/** A request to someone on the Users page. Neither side learns the other's email. */
export async function sendRequestToUser(me: Me, to: { uid: string; name: string }): Promise<void> {
  const batch = writeBatch(db)
  batch.set(doc(requestsCol, `${me.uid}_${to.uid}`), {
    fromUid: me.uid,
    fromName: me.name.slice(0, 80),
    toUid: to.uid,
    toName: to.name.slice(0, 80),
    createdAt: serverTimestamp(),
  })
  addFriendNotice(batch, {
    event: 'request',
    toUid: to.uid,
    fromUid: me.uid,
    fromName: me.name,
  })
  await batch.commit()
}

/** Takes my request back, or declines one sent to me. */
export const deleteRequest = (id: string): Promise<void> => deleteDoc(doc(requestsCol, id))

function addFriendship(batch: WriteBatch, me: Me, other: string, code?: string) {
  batch.set(friendshipRef(me.uid, other), {
    uids: [me.uid, other].toSorted((a, b) => (a < b ? -1 : 1)),
    close: [],
    ...(code && { code }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  addFriendNotice(batch, {
    event: 'accepted',
    toUid: other,
    fromUid: me.uid,
    fromName: me.name,
  })
}

/**
 * Uses up every request between the two, whichever way it went (by email or from the Users
 * page): one left behind would let its recipient bring an ended friendship back.
 */
async function settleRequests(batch: WriteBatch, me: Me, other: string) {
  const find = (field: string, value: string) =>
    getDocs(query(requestsCol, where(field, '==', value)))
  const [byEmail, byUid, sent] = await Promise.all([
    find('toEmail', normalizeEmail(me.email)),
    find('toUid', me.uid),
    find('fromUid', me.uid),
  ])
  const theirs = [...byEmail.docs, ...byUid.docs].filter((d) => d.data().fromUid === other)
  const email: unknown = theirs.find((d) => d.data().fromEmail)?.data().fromEmail
  const mine = sent.docs.filter((d) => {
    const data = d.data()
    return data.toUid === other || (email !== undefined && data.toEmail === email)
  })
  for (const d of [...theirs, ...mine]) batch.delete(d.ref)
}

export async function acceptRequest(me: Me, request: FriendRequest): Promise<void> {
  const batch = writeBatch(db)
  addFriendship(batch, me, request.fromUid)
  await settleRequests(batch, me, request.fromUid)
  await batch.commit()
}

/** The code of my invite link; made on first use. */
export async function myInviteCode(me: Me): Promise<string> {
  const mine = await getDocs(query(invitesCol, where('ownerUid', '==', me.uid)))
  const existing = mine.docs[0]
  if (existing) return existing.id
  const code = newFeedToken()
  await setDoc(doc(invitesCol, code), {
    ownerUid: me.uid,
    ownerName: me.name.slice(0, 80),
    createdAt: serverTimestamp(),
  })
  return code
}

/** Who an invite link belongs to; null when it was replaced or never existed. */
export async function loadInvite(code: string): Promise<FriendInvite | null> {
  const data = (await getDoc(doc(invitesCol, code))).data()
  return data
    ? { ownerUid: String(data.ownerUid ?? ''), ownerName: String(data.ownerName ?? '') }
    : null
}

/** Opening a friend's link and agreeing makes friends at once: sending it was their consent. */
export async function acceptInvite(me: Me, code: string, invite: FriendInvite): Promise<void> {
  const batch = writeBatch(db)
  addFriendship(batch, me, invite.ownerUid, code)
  await settleRequests(batch, me, invite.ownerUid)
  await batch.commit()
}

/** Asks to be close friends, or agrees when they asked first. */
export async function askClose(me: Me, friend: Friendship): Promise<void> {
  const batch = writeBatch(db)
  batch.update(friendshipRef(me.uid, friend.uid), {
    close: arrayUnion(me.uid),
    updatedAt: serverTimestamp(),
  })
  addFriendNotice(batch, {
    event: friend.closeness === 'invited' ? 'closeBoth' : 'close',
    toUid: friend.uid,
    fromUid: me.uid,
    fromName: me.name,
  })
  await batch.commit()
}

/** Ends being close, takes the wish back or declines theirs: always for both sides. */
export async function endClose(me: Me, friend: Friendship): Promise<void> {
  const batch = writeBatch(db)
  batch.update(friendshipRef(me.uid, friend.uid), { close: [], updatedAt: serverTimestamp() })
  await batch.commit()
}

/**
 * Ends the friendship for both. My invite link goes with it, otherwise the person could use
 * the old one to come back; the next time it is needed there is a new one.
 */
export async function removeFriend(me: Me, friend: Friendship): Promise<void> {
  const links = await getDocs(query(invitesCol, where('ownerUid', '==', me.uid)))
  const batch = writeBatch(db)
  batch.delete(friendshipRef(me.uid, friend.uid))
  for (const link of links.docs) batch.delete(link.ref)
  await batch.commit()
}
