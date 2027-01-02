import { adminDb, SUBSCRIPTIONS, type Snapshot } from './_lib/admin.js'
import { deliver, readVapid } from './_lib/deliver.js'
import { resolveFriendPush } from './_lib/friendPush.js'
import { json, readJson } from './_lib/firebase.js'
import type { Locale } from './_lib/layout.js'
import { resolveMember } from './_lib/memberMail.js'
import { friendMessage, pushMessage, suggestionMessage, type PushKind } from './_lib/pushText.js'
import { resolveSuggestion } from './_lib/suggestion.js'

// POST /api/push-notify { collection, id, email | uid, kind: 'shared' | 'role' }: a push to every
// browser the member has subscribed. Same checks as the emails (resolveMember): the caller
// owns the list or plan and the address is one of its members. Text and role come from the
// document and from the language each browser subscribed with, not from the request.
// Also { collection: 'plans', id, proposalId, kind: 'proposal' | 'answer' }: a film suggestion
// in a movie marathon, to the owner or to the suggestion's author (see _lib/suggestion.ts).
// And { kind: 'friend', event, email | uid }: a friend request or an answer (_lib/friendPush.ts).
export async function POST(request: Request): Promise<Response> {
  const db = adminDb()
  const vapid = readVapid()
  if (!db || !vapid) return json({ error: 'not-configured' }, 503)

  const input = ((await readJson(request.clone())) ?? {}) as {
    kind?: unknown
    id?: unknown
    proposalId?: unknown
    event?: unknown
    email?: unknown
    uid?: unknown
  }
  const send = async (docs: Snapshot[], build: (locale: Locale) => object) =>
    json({ ok: true, sent: await deliver(docs, vapid, build) })

  if (input.kind === 'proposal' || input.kind === 'answer') {
    const push = await resolveSuggestion(request, input.kind, input)
    if (push instanceof Response) return push
    const subscriptions = await db
      .collection(SUBSCRIPTIONS)
      .where('uid', '==', push.uid)
      .limit(10)
      .get()
    return send(subscriptions.docs, (locale) => suggestionMessage(locale, push.kind, push))
  }

  if (input.kind === 'friend') {
    const push = await resolveFriendPush(request, input)
    if (push instanceof Response) return push
    const [field, value] = 'email' in push.to ? ['email', push.to.email] : ['uid', push.to.uid]
    const subscriptions = await db
      .collection(SUBSCRIPTIONS)
      .where(field, '==', value)
      .limit(10)
      .get()
    return send(subscriptions.docs, (locale) => friendMessage(locale, push.kind, push.from))
  }

  const resolved = await resolveMember(request)
  if (resolved instanceof Response) return resolved
  const { context } = resolved
  const { kind } = input
  if (kind !== 'shared' && kind !== 'role') return json({ error: 'bad-request' }, 400)

  const subscriptions = await db
    .collection(SUBSCRIPTIONS)
    .where(context.uid ? 'uid' : 'email', '==', context.uid ?? context.email)
    .limit(10)
    .get()
  const path = new URL(context.openUrl).pathname
  return send(subscriptions.docs, (locale) =>
    pushMessage(locale, kind as PushKind, {
      owner: context.owner,
      name: context.name,
      role: context.role,
      path,
      tag: `${kind}:${path}`,
    }),
  )
}
