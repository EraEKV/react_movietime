import i18n from '../shared/i18n'
import { relativeTime } from '../shared/lib/relativeTime'
import { validateEmail } from '../shared/lib/validation'
import type {
  Closeness,
  Friend,
  FriendRequest,
  Friendship,
  Presence,
  Relation,
} from '../types/friends'
import { offlineMessage } from './listErrors'
import { normalizeEmail } from './sharing'

// Pure helpers for friends; the rules (firestore.rules, "friends") are the source of truth.

/** The id of a friendship: both uids, the smaller one first, so a pair has one document. */
export const pairId = (a: string, b: string) => (a < b ? `${a}_${b}` : `${b}_${a}`)

/** `close` holds the uids that want to be close friends. */
export function closenessOf(close: string[], me: string, other: string): Closeness {
  const mine = close.includes(me)
  const theirs = close.includes(other)
  if (mine && theirs) return 'close'
  return mine ? 'asked' : theirs ? 'invited' : 'none'
}

/** What someone on the Users page is to me. Being friends settles any request left over. */
export function relationOf(
  uid: string,
  known: { friendships: Friendship[]; incoming: FriendRequest[]; outgoing: FriendRequest[] },
): Relation {
  if (known.friendships.some((f) => f.uid === uid)) return 'friend'
  if (known.incoming.some((r) => r.fromUid === uid)) return 'incoming'
  return known.outgoing.some((r) => r.toUid === uid) ? 'outgoing' : 'none'
}

/** The app repeats "I'm here" this often while it is on screen. */
export const BEAT_MS = 4 * 60 * 1000
/** A missed beat and a bit: the app was closed without saying goodbye. */
export const ONLINE_MS = 6 * 60 * 1000
/** Away for less than this (a look at another tab) is not leaving. */
export const LEAVE_MS = 20 * 1000

export const isOnline = (presence: Presence | null, now: number) =>
  presence !== null && presence.active && now - presence.seenAt < ONLINE_MS

/** "Online", "Last seen 5 minutes ago", or nothing when they haven't been seen yet. */
export function presenceLabel(presence: Presence | null, now: number): string | null {
  if (!presence) return null
  if (isOnline(presence, now)) return i18n.t('friends:online')
  if (now - presence.seenAt < 60_000) return i18n.t('friends:justLeft')
  const time = relativeTime(new Date(presence.seenAt).toISOString(), new Date(now))
  return i18n.t('friends:lastSeen', { time })
}

/** Online first, then by name. */
export const byPresence = (now: number) => (a: Friend, b: Friend) =>
  Number(isOnline(b.presence, now)) - Number(isOnline(a.presence, now)) ||
  (a.card?.name ?? '').localeCompare(b.card?.name ?? '')

/** The error under the email field, or null when the request can be sent. */
export function validateFriendEmail(
  raw: string,
  ownEmail: string | null,
  outgoing: FriendRequest[],
): string | null {
  const email = normalizeEmail(raw)
  if (!email) return i18n.t('friends:add.enterEmail')
  if (validateEmail(email)) return i18n.t('friends:add.fullEmail')
  if (ownEmail && email === normalizeEmail(ownEmail)) return i18n.t('friends:add.ownEmail')
  if (outgoing.some((r) => r.toEmail === email)) return i18n.t('friends:add.already')
  return null
}

/** A failed write → a sentence. The service already words the offline case itself. */
export function friendErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message === offlineMessage()) return error.message
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null
  return i18n.t(code === 'permission-denied' ? 'friends:changed' : 'friends:failed')
}

const INVITE_CODE = /^[A-Za-z0-9_-]{32}$/
export const isInviteCode = (value: string | undefined): value is string =>
  value !== undefined && INVITE_CODE.test(value)

export const friendInviteUrl = (origin: string, code: string) => `${origin}/friends/invite/${code}`
