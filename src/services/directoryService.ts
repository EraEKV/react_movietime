import {
  collection,
  deleteDoc,
  doc,
  endAt,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  startAt,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import type { DirectoryPerson, PersonCard } from '../types/friends'
import { parseAvatar } from '../utils/avatar'
import { db } from './firestore'

// directory/{uid}: the people on the Users page (docs/DATA_MODEL.md). A document is there only
// while its person wants to be shown; it is a copy of their card, never their email.
const directoryCol = collection(db, 'directory')

/** Each person on the page also loads their lists, so the pages are small. */
export const DIRECTORY_PAGE = 12

const toPerson = (uid: string, data: DocumentData): DirectoryPerson => ({
  uid,
  name: String(data.name ?? ''),
  photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
  avatar: parseAvatar(data.avatar),
})

/** The card as it is saved here; `nameLower` is what the search looks at. */
export const toEntry = (card: PersonCard) => ({
  ...card,
  nameLower: card.name.toLowerCase(),
  updatedAt: serverTimestamp(),
})

export async function showMe(uid: string): Promise<void> {
  const data = (await getDoc(doc(db, 'people', uid))).data()
  if (!data) throw new Error('The card is not saved yet.')
  const { name, photoURL, avatar } = toPerson(uid, data)
  await setDoc(doc(directoryCol, uid), toEntry({ name, photoURL, avatar }))
}

export const hideMe = (uid: string): Promise<void> => deleteDoc(doc(directoryCol, uid))

/** One person, live; null when they aren't on the Users page (any more). */
export function watchEntry(
  uid: string,
  onData: (person: DirectoryPerson | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(directoryCol, uid),
    (snapshot) => {
      const data = snapshot.data()
      onData(data ? toPerson(uid, data) : null)
    },
    onError,
  )
}

export interface DirectoryPage {
  people: DirectoryPerson[]
  /** Where the next page starts; null on the last one. */
  next: QueryDocumentSnapshot | null
}

/** People by name; `search` matches the beginning of it (Firestore can't look inside). */
export async function loadDirectory(
  search: string,
  after: QueryDocumentSnapshot | null,
): Promise<DirectoryPage> {
  const start = search.toLowerCase()
  const snapshot = await getDocs(
    query(
      directoryCol,
      orderBy('nameLower'),
      ...(after ? [startAfter(after)] : start ? [startAt(start)] : []),
      ...(start ? [endAt(`${start}\uf8ff`)] : []),
      limit(DIRECTORY_PAGE + 1),
    ),
  )
  const docs = snapshot.docs.slice(0, DIRECTORY_PAGE)
  return {
    people: docs.map((d) => toPerson(d.id, d.data())),
    next: snapshot.size > DIRECTORY_PAGE ? (docs.at(-1) ?? null) : null,
  }
}
