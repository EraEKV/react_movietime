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
import type { EpisodeRef } from '../types/player'
import type { LinkedTv, TvNow, TvWatched } from '../types/tv'
import type { MediaKey } from '../types/media'
import { db } from './firestore'

// tvs/{code}: a TV linked to an account. The TV isn't signed in: it makes up the code, shows it
// and listens to the document with that id. The owner's phone creates the document and writes
// `now`. Knowing the code is what lets the TV read it (firestore.rules), and write `watched`.

const tvsCol = collection(db, 'tvs')
const tvRef = (code: string) => doc(tvsCol, code)

const toMillis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : 0)

const toEpisode = (data: DocumentData): EpisodeRef | null =>
  typeof data.season === 'number' && typeof data.episode === 'number'
    ? { season: data.season, episode: data.episode }
    : null

function toNow(value: unknown): TvNow | null {
  const now = value as DocumentData | null | undefined
  if (!now || typeof now.kpId !== 'number' || typeof now.title !== 'string') return null
  return {
    mediaKey: now.mediaKey as MediaKey,
    title: now.title,
    kpId: now.kpId,
    episode: toEpisode(now),
    player: typeof now.player === 'number' ? now.player : null,
    translation: typeof now.translation === 'string' ? now.translation : null,
    sentAt: toMillis(now.sentAt),
  }
}

function toWatched(value: unknown): TvWatched | null {
  const watched = value as DocumentData | null | undefined
  return typeof watched?.mediaKey === 'string'
    ? {
        mediaKey: watched.mediaKey as MediaKey,
        episode: toEpisode(watched),
        at: toMillis(watched.at),
      }
    : null
}

const toTv = (code: string, data: DocumentData): LinkedTv => ({
  code,
  now: toNow(data.now),
  watched: toWatched(data.watched),
})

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
      if (data) onData(toTv(code, data))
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
      onData(first ? toTv(first.id, first.data()) : null)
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

/** What to open: the choices left out are made on the TV. */
export type TvRequest = Pick<TvNow, 'mediaKey' | 'title' | 'kpId'> &
  Partial<Pick<TvNow, 'episode' | 'player' | 'translation'>>

/** Opens a title on the TV. Fields without a value are left out, as older rules expect. */
export async function sendToTv(code: string, request: TvRequest): Promise<void> {
  const { mediaKey, title, kpId, episode, player, translation } = request
  await updateDoc(tvRef(code), {
    now: {
      mediaKey,
      title,
      kpId,
      ...episode,
      ...(player && { player }),
      ...(translation && { translation }),
      sentAt: serverTimestamp(),
    },
  })
}

/** From the TV: this was watched to the end. */
export async function reportWatched(
  code: string,
  { mediaKey, episode }: Pick<TvWatched, 'mediaKey' | 'episode'>,
): Promise<void> {
  await updateDoc(tvRef(code), { watched: { mediaKey, ...episode, at: serverTimestamp() } })
}

/** From the phone: it is in the library now. */
export async function clearWatched(code: string): Promise<void> {
  await updateDoc(tvRef(code), { watched: null })
}
