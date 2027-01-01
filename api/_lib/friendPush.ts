import { bearer, json, readDoc, readEnv, verifyToken, type Field } from './firebase.js'
import type { FriendPushKind } from './pushText.js'
import { FRESH_MS } from './suggestion.js'

// The push about friends (POST /api/push-notify with kind 'friend'). Nothing is trusted from
// the request but the caller's ID token: the request or friendship is read back with it, and a
// push goes out only when that document says the thing has just happened.

const KINDS: readonly FriendPushKind[] = ['request', 'accepted', 'close', 'closeBoth']
const UID = /^[A-Za-z0-9:-]{1,128}$/
const EMAIL = /^[^\s@/]+@[^\s@/]+$/

export interface FriendPush {
  kind: FriendPushKind
  /** Whose browsers get it. */
  to: { email: string } | { uid: string }
  from: string
}

const at = (field: Field | undefined) => Date.parse(field?.timestampValue ?? '')
const fresh = (field: Field | undefined, now: number) => now - at(field) <= FRESH_MS
const texts = (field: Field | undefined) =>
  field?.arrayValue?.values?.map((v) => v.stringValue ?? '') ?? []

/** Same id as the app makes (utils/friends.ts pairId): the smaller uid first. */
const pairId = (a: string, b: string) => (a < b ? `${a}_${b}` : `${b}_${a}`)

/** Whether the friendship backs what the caller wants to tell the other person. */
export function friendshipBacks(
  kind: Exclude<FriendPushKind, 'request'>,
  caller: string,
  friendship: Record<string, Field>,
  now: number,
): boolean {
  if (kind === 'accepted') return fresh(friendship.createdAt, now)
  const close = texts(friendship.close)
  return (
    close.includes(caller) &&
    close.length === (kind === 'close' ? 1 : 2) &&
    fresh(friendship.updatedAt, now)
  )
}

export async function resolveFriendPush(
  request: Request,
  input: { event?: unknown; email?: unknown; uid?: unknown },
): Promise<FriendPush | Response> {
  const env = readEnv()
  if (!env) return json({ error: 'not-configured' }, 503)
  const idToken = bearer(request)
  if (!idToken) return json({ error: 'unauthenticated' }, 401)
  const kind = KINDS.find((k) => k === input.event)
  const { email, uid } = input
  const valid =
    kind === 'request'
      ? (typeof email === 'string' && EMAIL.test(email)) ||
        (typeof uid === 'string' && UID.test(uid))
      : typeof uid === 'string' && UID.test(uid)
  if (!kind || !valid) return json({ error: 'bad-request' }, 400)
  const caller = await verifyToken(env, idToken)
  if (!caller) return json({ error: 'unauthenticated' }, 401)

  if (kind === 'request') {
    // From the Users page a request goes to a uid, otherwise to an email.
    const to = typeof email === 'string' ? { email: email.toLowerCase() } : { uid: String(uid) }
    const id = encodeURIComponent(`${caller.uid}_${'email' in to ? to.email : to.uid}`)
    const doc = await readDoc(env, idToken, `friendRequests/${id}`)
    if (!doc || !fresh(doc.fields.createdAt, Date.now())) return json({ error: 'forbidden' }, 403)
    return { kind, to, from: doc.fields.fromName?.stringValue ?? '' }
  }
  const other = String(uid)
  const [friendship, card] = await Promise.all([
    readDoc(env, idToken, `friendships/${pairId(caller.uid, other)}`),
    readDoc(env, idToken, `people/${caller.uid}`),
  ])
  if (!friendship || !friendshipBacks(kind, caller.uid, friendship.fields, Date.now())) {
    return json({ error: 'forbidden' }, 403)
  }
  return {
    kind,
    to: { uid: other },
    from: card?.fields.name?.stringValue || caller.displayName,
  }
}
