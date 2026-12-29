import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import type { LinkedTv, TvNow } from '../types/tv'
import type { MediaKey } from '../types/media'
import { db } from './firestore'

// tvs/{code}: a TV linked to an account. The TV isn't signed in: it makes up the code, shows it
// and listens to the document with that id. The owner's phone creates the document and writes
// `now`. Knowing the code is what lets the TV read it (firestore.rules).

const tvsCol = collection(db, 'tvs')
const tvRef = (code: string) => doc(tvsCol, code)

function toNow(value: unknown): TvNow | null {
  const now = value as DocumentData | null | undefined
  if (!now || typeof now.kpId !== 'number' || typeof now.title !== 'string') return null
  return {
    mediaKey: now.mediaKey as MediaKey,
    title: now.title,
    kpId: now.kpId,
    sentAt: now.sentAt instanceof Timestamp ? now.sentAt.toMillis() : 0,
  }
}

/** For the TV: its own document, or null while nobody has linked it. */
export function watchTv(
  code: string,
  onData: (tv: LinkedTv | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    tvRef(code),
    (snap) => {
      const data = snap.data()
      if (data) onData({ code, now: toNow(data.now) })
      // "Not in the cache" says nothing about the server: wait for its answer.
      else if (!snap.metadata.fromCache) onData(null)
    },
    onError,
  )
}

/** For the phone: the TV linked to this account, or null. */
export function watchLinkedTv(
  uid: string,
  onData: (tv: LinkedTv | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(tvsCol, where('ownerUid', '==', uid)),
    (snap) => {
      const first = snap.docs[0]
      onData(first ? { code: first.id, now: toNow(first.data().now) } : null)
    },
    onError,
  )
}

/** Links the TV that shows `code`. One TV per account: the one linked before is let go. */
export async function linkTv(uid: string, code: string): Promise<void> {
  const linked = await getDocs(query(tvsCol, where('ownerUid', '==', uid)))
  const batch = writeBatch(db)
  for (const old of linked.docs) if (old.id !== code) batch.delete(old.ref)
  batch.set(tvRef(code), { ownerUid: uid, linkedAt: serverTimestamp(), now: null })
  await batch.commit()
}

export async function unlinkTv(code: string): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(tvRef(code))
  await batch.commit()
}

/** Opens a title on the TV. */
export async function sendToTv(code: string, now: Omit<TvNow, 'sentAt'>): Promise<void> {
  await updateDoc(tvRef(code), { now: { ...now, sentAt: serverTimestamp() } })
}
