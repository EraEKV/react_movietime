import type { User } from 'firebase/auth'
import {
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import type { UserAvatar, UserProfile } from '../types/auth'
import type { Preferences } from '../shared/types/preferences'
import { isLanguage, isTheme } from '../storage/preferencesStorage'
import { toEntry } from './directoryService'
import { db } from './firestore'

import { newFeedToken } from '../utils/calendarFeed'
import { localTimeZone } from '../utils/calendar'
import { parseAvatar } from '../utils/avatar'

const profileRef = (uid: string) => doc(db, 'users', uid)

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null
}

/** Firestore data → app type; Timestamps become ISO strings so the result is serializable. */
function toProfile(data: DocumentData): UserProfile {
  return {
    displayName: String(data.displayName ?? ''),
    email: String(data.email ?? ''),
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
    avatar: parseAvatar(data.avatar),
    providers: Array.isArray(data.providers) ? data.providers.map(String) : [],
    settings: isSettings(data.settings) ? (data.settings as Preferences) : null,
    icsToken: typeof data.icsToken === 'string' ? data.icsToken : null,
    icsTimeZone: typeof data.icsTimeZone === 'string' ? data.icsTimeZone : null,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  }
}

/** Same limit as the rules and the settings form. */
export const MAX_NAME = 40

function fallbackName(user: User): string {
  const name = user.displayName?.trim() || user.email?.split('@')[0] || 'Movie fan'
  return name.slice(0, MAX_NAME)
}

const isSettings = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  isTheme((value as Record<string, unknown>).theme) &&
  isLanguage((value as Record<string, unknown>).language)

/**
 * Creates `users/{uid}` on the first sign-in; on later sign-ins refreshes the fields that come
 * from the auth provider (a Google photo can change). Name and settings stay the user's own:
 * `settings` (this device's choice) is written only when the account has none yet —
 * otherwise the account wins and the preferences listener applies it on this device.
 */
export async function ensureProfile(user: User, settings: Preferences): Promise<void> {
  const ref = profileRef(user.uid)
  const fromAuth = {
    email: (user.email ?? '').toLowerCase(),
    photoURL: user.photoURL,
    providers: user.providerData.map((p) => p.providerId),
    updatedAt: serverTimestamp(),
  }

  const snapshot = await getDoc(ref)
  const data = snapshot.data()
  if (data) {
    const name = typeof data.displayName === 'string' ? data.displayName.trim() : ''
    await updateDoc(ref, {
      ...fromAuth,
      // Older documents may lack settings or carry a name the rules no longer accept.
      ...(!isSettings(data.settings) && { settings }),
      ...((name.length < 1 || name.length > MAX_NAME) && { displayName: fallbackName(user) }),
    })
    return
  }
  await setDoc(ref, {
    ...fromAuth,
    displayName: fallbackName(user),
    settings,
    createdAt: serverTimestamp(),
  })
}

/** Live profile. Returns the unsubscribe function: call it in an effect cleanup. */
export function watchProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(
    profileRef(uid),
    (snapshot) => {
      // 'estimate' fills a just-written serverTimestamp() with local time instead of null.
      const data = snapshot.data({ serverTimestamps: 'estimate' })
      onData(data ? toProfile(data) : null)
    },
    onError,
  )
}

let published = ''

/**
 * Keeps `people/{uid}` (the name and picture friends see) equal to the profile, which stays
 * private because it holds the email and the calendar secret. Called with every profile
 * snapshot; reads the card once per visit and writes only what changed. The copy on the Users
 * page, if they are on it, follows.
 */
export async function publishCard(uid: string, profile: UserProfile): Promise<void> {
  const name = profile.displayName.trim().slice(0, MAX_NAME)
  const card = { name, photoURL: profile.photoURL, avatar: profile.avatar }
  const key = JSON.stringify([uid, card])
  if (!name || key === published) return
  const before = published
  published = key
  try {
    const ref = doc(db, 'people', uid)
    const data = (await getDoc(ref)).data()
    const saved = data && {
      name: data.name,
      photoURL: data.photoURL,
      avatar: parseAvatar(data.avatar),
    }
    if (JSON.stringify([uid, saved]) === key) return
    const entry = doc(db, 'directory', uid)
    const listed = (await getDoc(entry)).exists()
    const batch = writeBatch(db)
    batch.set(ref, { ...card, updatedAt: serverTimestamp() })
    if (listed) batch.set(entry, toEntry(card))
    await batch.commit()
  } catch (error) {
    published = before // Try again with the next snapshot.
    throw error
  }
}

/** Saves the name or the settings. Resolves when the server has accepted the change. */
export async function updateUserProfile(
  uid: string,
  changes: { displayName?: string; settings?: Preferences },
): Promise<void> {
  await updateDoc(profileRef(uid), { ...changes, updatedAt: serverTimestamp() })
}

/** Saves the chosen avatar, or removes it (back to the Google photo or the initials). */
export async function saveAvatar(uid: string, avatar: UserAvatar | null): Promise<void> {
  await updateDoc(profileRef(uid), {
    avatar: avatar ?? deleteField(),
    updatedAt: serverTimestamp(),
  })
}

/**
 * Creates the calendar subscription link, or replaces it (the old address stops working).
 * The device's time zone goes along: the feed writes sessions as wall-clock times in it.
 */
export async function renewCalendarFeed(uid: string): Promise<string> {
  const icsToken = newFeedToken()
  await updateDoc(profileRef(uid), {
    icsToken,
    icsTimeZone: localTimeZone(),
    updatedAt: serverTimestamp(),
  })
  return icsToken
}

/** Turns the link off: the address stops working and the profile forgets it. */
export async function removeCalendarFeed(uid: string): Promise<void> {
  await updateDoc(profileRef(uid), {
    icsToken: deleteField(),
    icsTimeZone: deleteField(),
    updatedAt: serverTimestamp(),
  })
}

/** The user moved to another time zone: the feed follows. */
export async function syncCalendarZone(uid: string): Promise<void> {
  await updateDoc(profileRef(uid), { icsTimeZone: localTimeZone(), updatedAt: serverTimestamp() })
}
