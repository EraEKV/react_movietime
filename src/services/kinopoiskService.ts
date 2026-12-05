import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import type { MediaKey } from '../types/media'
import { db } from './firestore'

/** Where an id shared with everyone came from: never typed in by hand. */
export type KpSource = 'wikidata' | 'api'

// kinopoisk/{mediaKey}: Kinopoisk ids found automatically, shared by every user, so a title
// is looked up in Wikidata or the paid API only once. Written once and never changed:
// a user's own correction lives on their library entry (`kpId`).
const kpRef = (key: MediaKey) => doc(db, 'kinopoisk', key)

/** The shared id, or null when nobody has found it yet (or Firestore can't be reached). */
export async function getSharedKpId(key: MediaKey): Promise<number | null> {
  try {
    const snapshot = await getDoc(kpRef(key))
    const kpId: unknown = snapshot.data()?.kpId
    return typeof kpId === 'number' && kpId > 0 ? kpId : null
  } catch {
    return null
  }
}

/** Shares an id found automatically. Needs a signed-in user; failures are ignored. */
export function shareKpId(key: MediaKey, kpId: number, source: KpSource): void {
  setDoc(kpRef(key), { kpId, source, createdAt: serverTimestamp() }).catch(() => {
    // Already shared by someone else (create-only), offline, or rules not deployed yet.
  })
}
