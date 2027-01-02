import i18n, { currentLocale } from '../shared/i18n'
import { relativeTime } from '../shared/lib/relativeTime'
import { validateEmail } from '../shared/lib/validation'
import type { Closeness, Friend, FriendRequest, Friendship, Relation } from '../types/friends'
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

export const isOnline = (presence: Friend['presence']) => presence?.active === true

/** "Online", "Last seen 5 minutes ago"… Empty (but as tall as a line) while it is unknown. */
export function presenceLabel(presence: Friend['presence'], now: number): string {
  if (presence === undefined) return '\u00a0'
  if (presence === null) return i18n.t('friends:notSeen')
  if (isOnline(presence)) return i18n.t('friends:online')
  if (now - presence.seenAt < 60_000) return i18n.t('friends:justLeft')
  const time = relativeTime(new Date(presence.seenAt).toISOString(), new Date(now))
  return i18n.t('friends:lastSeen', { time })
}

/** Online first, then by name. */
export const byPresence = (a: Friend, b: Friend) =>
  Number(isOnline(b.presence)) - Number(isOnline(a.presence)) ||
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

/** "Dana and Aidar", "Dana, Aidar, +2 more": the first `max` names and how many are left. */
export function listNames(names: string[], max: number, locale = currentLocale()): string {
  const rest = names.length - max
  const shown = names.slice(0, max)
  if (rest > 0) return [...shown, i18n.t('actions.more', { count: rest })].join(', ')
  // Some browsers have no Kazakh data and would say "and" in another language.
  return Intl.ListFormat.supportedLocalesOf(locale).length > 0
    ? new Intl.ListFormat(locale).format(shown)
    : shown.join(', ')
}
