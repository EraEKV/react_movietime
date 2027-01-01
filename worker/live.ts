// The live connection: checks who is calling, hands the WebSocket to the person's own Durable
// Object, and the object itself. What it does is in worker/person.ts, free of Cloudflare's types.

import { DurableObject, type DurableObjectState } from 'cloudflare:workers'
import { adminDb } from '../api/_lib/admin.js'
import { json, readEnv, verifyToken } from '../api/_lib/firebase.js'
import { LIVE_PROTOCOL } from '../api/_lib/live.js'
import type { LiveStatus } from '../api/_lib/live.js'
import { MAX_SOCKETS, Person, type PersonCalls, PING, PONG, type Socket } from './person.js'

interface PersonStub extends PersonCalls {
  fetch(request: Request): Promise<Response>
}

export interface LiveEnv {
  PEOPLE: { idFromName(name: string): unknown; get(id: unknown): PersonStub }
}

/** Set by connect() only: whatever the browser sent under this name is replaced. */
const UID_HEADER = 'x-live-uid'
/** Far above anyone's real number of friends. */
const MAX_FRIENDS = 500

const personOf = (env: LiveEnv, uid: string) => env.PEOPLE.get(env.PEOPLE.idFromName(uid))

/** GET /api/live: only for a signed-in person with a verified email, like friends themselves. */
export async function connect(request: Request, env: LiveEnv): Promise<Response> {
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
    return json({ error: 'websocket-only' }, 426)
  }
  const firebase = readEnv()
  if (!firebase || !adminDb()) return json({ error: 'not-configured' }, 503)
  const offered = (request.headers.get('sec-websocket-protocol') ?? '').split(',')
  const [protocol, token = ''] = offered.map((part) => part.trim())
  if (protocol !== LIVE_PROTOCOL) return json({ error: 'bad-request' }, 400)
  const caller = await verifyToken(firebase, token)
  if (!caller) return json({ error: 'unauthenticated' }, 401)
  if (!caller.emailVerified) return json({ error: 'email-not-verified' }, 403)

  const headers = new Headers(request.headers)
  headers.set(UID_HEADER, caller.uid)
  // The token has done its work and goes no further.
  headers.set('sec-websocket-protocol', LIVE_PROTOCOL)
  return personOf(env, caller.uid).fetch(new Request(request, { headers }))
}

async function friendsOf(uid: string): Promise<string[]> {
  const db = adminDb()
  if (!db) throw new Error('No service account')
  const { docs } = await db
    .collection('friendships')
    .where('uids', 'array-contains', uid)
    .limit(MAX_FRIENDS)
    .get()
  return docs.flatMap((doc) => {
    const uids = doc.get('uids')
    return Array.isArray(uids)
      ? uids.filter((other): other is string => typeof other === 'string' && other !== uid)
      : []
  })
}

export class PersonObject extends DurableObject<LiveEnv> implements PersonCalls {
  private readonly person: Person

  constructor(ctx: DurableObjectState, env: LiveEnv) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
    this.person = new Person(ctx, {
      person: (uid) => personOf(env, uid),
      friendsOf,
      now: () => Date.now(),
    })
  }

  async fetch(request: Request): Promise<Response> {
    const uid = request.headers.get(UID_HEADER)
    if (!uid) return json({ error: 'bad-request' }, 400)
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return json({ error: 'too-many' }, 429)
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    // Not awaited: the browser gets its connection at once, the friends follow as a message.
    this.ctx.waitUntil(this.person.opened(uid, server))
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': LIVE_PROTOCOL },
    } as ResponseInit)
  }

  async webSocketMessage(_socket: Socket, data: unknown) {
    await this.person.message(data)
  }

  async webSocketClose(socket: Socket, code: number) {
    // Completes the closing handshake; these codes may not be sent.
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) socket.close(code)
    else socket.close()
    await this.person.closed(socket)
  }

  async webSocketError(socket: Socket) {
    await this.person.closed(socket)
  }

  async alarm() {
    await this.person.alarm()
  }

  // Called by the objects of friends.
  async status(): Promise<LiveStatus> {
    return this.person.status()
  }
  async notice(from: string, status: LiveStatus): Promise<LiveStatus> {
    return this.person.notice(from, status)
  }
  async dropped(from: string): Promise<void> {
    await this.person.dropped(from)
  }
}
