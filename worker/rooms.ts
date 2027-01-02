// Rooms for watching together: who may open one and come in, and the Durable Object that holds
// it. What the object does is in worker/room.ts, free of Cloudflare's types.

import { DurableObject, type DurableObjectState } from 'cloudflare:workers'
import { adminDb, type Db, SUBSCRIPTIONS } from '../api/_lib/admin.js'
import { deliver, readVapid } from '../api/_lib/deliver.js'
import { bearer, type Caller, json, readEnv, readJson, verifyToken } from '../api/_lib/firebase.js'
import { PING, PONG } from '../api/_lib/live.js'
import { roomMessage } from '../api/_lib/pushText.js'
import { countUp } from '../api/_lib/redis.js'
import {
  isRoomId,
  readSeconds,
  readVideo,
  ROOM_PATH,
  ROOM_PROTOCOL,
  type RoomCard,
  type RoomPeek,
} from '../api/_lib/room.js'
import type { Socket } from './person.js'
import { type InviteRefusal, type NewRoom, Room } from './room.js'

interface RoomStub {
  fetch(request: Request): Promise<Response>
  create(room: NewRoom): Promise<void>
  peek(uid: string): Promise<RoomPeek | 'gone' | 'removed'>
  invite(
    from: string,
    to: string,
    card: RoomCard,
  ): Promise<{ title: string; name: string; again: boolean } | InviteRefusal>
}

export interface RoomEnv {
  ROOMS: { idFromName(name: string): unknown; get(id: unknown): RoomStub }
}

/** Set by this file only: whatever the browser sent under these names is replaced. */
const UID_HEADER = 'x-room-uid'
const CARD_HEADER = 'x-room-card'
/** Rooms one person may open in a day; far above anyone's real evenings. */
const PER_DAY = 40
const TWO_DAYS_S = 2 * 24 * 60 * 60
/** An invitation is for now: a phone that is off for longer doesn't need it. */
const INVITE_TTL_S = 30 * 60
/** Longer than any film evening. */
const TURN_TTL_S = 8 * 60 * 60
const UID = /^[A-Za-z0-9:-]{1,128}$/
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

const roomOf = (env: RoomEnv, id: string) => env.ROOMS.get(env.ROOMS.idFromName(id))

/** Long enough that nobody finds a room by guessing: the link is what lets people in. */
const newId = (length: number) =>
  Array.from(crypto.getRandomValues(new Uint32Array(length)), (n) => LETTERS[n % 62]).join('')

/** Same id as the app makes (utils/friends.ts pairId): the smaller uid first. */
const pairId = (a: string, b: string) => (a < b ? `${a}_${b}` : `${b}_${a}`)

/** What the others see of a person: their card, as their friends know it. */
async function cardOf(db: Db | null, uid: string, fallback = ''): Promise<RoomCard> {
  const card = await db
    ?.collection('people')
    .doc(uid)
    .get()
    .catch(() => null)
  const name = card?.get('name')
  const photoURL = card?.get('photoURL')
  return {
    name: (typeof name === 'string' && name ? name : fallback).slice(0, 80),
    photoURL: typeof photoURL === 'string' ? photoURL : null,
    avatar: card?.get('avatar') ?? null,
  }
}

/** Rooms are for people with an account and a verified email, like friends. */
async function callerOf(token: string): Promise<Caller | Response> {
  const firebase = readEnv()
  if (!firebase) return json({ error: 'not-configured' }, 503)
  const caller = token ? await verifyToken(firebase, token) : null
  if (!caller) return json({ error: 'unauthenticated' }, 401)
  return caller.emailVerified ? caller : json({ error: 'email-not-verified' }, 403)
}

/**
 * - `POST /api/room`: opens a room;
 * - `GET /api/room/ice`: what two browsers need to connect a call;
 * - `GET /api/room/<id>`: what is watched there and who is in;
 * - `GET /api/room/<id>/live`: the WebSocket;
 * - `POST /api/room/<id>/invite`: a notification for a friend.
 */
export async function handleRoom(request: Request, url: URL, env: RoomEnv): Promise<Response> {
  if (url.pathname === `${ROOM_PATH}/ice`) {
    return request.method === 'GET' ? ice(request) : json({ error: 'not-found' }, 404)
  }
  const [id, action, ...rest] = url.pathname.slice(ROOM_PATH.length + 1).split('/')
  if (rest.length > 0 || (id && !isRoomId(id))) return json({ error: 'not-found' }, 404)
  const route = `${request.method} ${id ? 'id' : ''}${action === undefined ? '' : `/${action}`}`
  switch (route) {
    case 'POST ':
      return create(request, env)
    case 'GET id':
      return peek(request, env, id ?? '')
    case 'GET id/live':
      return connect(request, env, id ?? '')
    case 'POST id/invite':
      return invite(request, env, id ?? '')
    default:
      return json({ error: 'not-found' }, 404)
  }
}

async function create(request: Request, env: RoomEnv): Promise<Response> {
  const caller = await callerOf(bearer(request))
  if (caller instanceof Response) return caller
  const body = (await readJson(request)) as Record<string, unknown> | null
  const video = readVideo(body?.video)
  if (!video) return json({ error: 'bad-request' }, 400)
  const day = new Date().toISOString().slice(0, 10)
  const opened = await countUp(`room:count:${day}:${caller.uid}`, TWO_DAYS_S)
  if (opened !== null && opened > PER_DAY) return json({ error: 'daily-limit' }, 429)
  const id = newId(20)
  const voice = body?.voice === true
  await roomOf(env, id).create({
    ...{ id, video, voice },
    creator: caller.uid,
    at: readSeconds(body?.at) ?? 0,
  })
  return json({ id })
}

async function peek(request: Request, env: RoomEnv, id: string): Promise<Response> {
  const caller = await callerOf(bearer(request))
  if (caller instanceof Response) return caller
  const found = await roomOf(env, id).peek(caller.uid)
  return typeof found === 'string' ? json({ error: found }, 404) : json(found)
}

async function connect(request: Request, env: RoomEnv, id: string): Promise<Response> {
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
    return json({ error: 'websocket-only' }, 426)
  }
  const offered = (request.headers.get('sec-websocket-protocol') ?? '').split(',')
  const [protocol, token = ''] = offered.map((part) => part.trim())
  if (protocol !== ROOM_PROTOCOL) return json({ error: 'bad-request' }, 400)
  const caller = await callerOf(token)
  if (caller instanceof Response) return caller

  const headers = new Headers(request.headers)
  headers.set(UID_HEADER, caller.uid)
  // Headers carry only Latin letters.
  headers.set(
    CARD_HEADER,
    encodeURIComponent(JSON.stringify(await cardOf(adminDb(), caller.uid, caller.displayName))),
  )
  // The token has done its work and goes no further.
  headers.set('sec-websocket-protocol', ROOM_PROTOCOL)
  return roomOf(env, id).fetch(new Request(request, { headers }))
}

/**
 * Addresses for connecting a call. Without the TURN key people still hear each other directly,
 * only some networks don't allow that. The key itself stays here: browsers get a pass for a few
 * hours.
 */
async function ice(request: Request): Promise<Response> {
  const caller = await callerOf(bearer(request))
  if (caller instanceof Response) return caller
  const direct = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] }
  const { TURN_KEY_ID, TURN_KEY_API_TOKEN } = process.env
  if (!TURN_KEY_ID || !TURN_KEY_API_TOKEN) return json(direct)
  try {
    const response = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${TURN_KEY_API_TOKEN}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ ttl: TURN_TTL_S }),
        signal: AbortSignal.timeout(5000),
      },
    )
    if (!response.ok) throw new Error(`TURN: ${response.status}`)
    return json((await response.json()) as { iceServers: object[] })
  } catch (error) {
    console.error('No TURN credentials', error)
    return json(direct)
  }
}

/** Puts an invitation into a friend's notifications, and a push on top when it can. */
async function invite(request: Request, env: RoomEnv, id: string): Promise<Response> {
  const caller = await callerOf(bearer(request))
  if (caller instanceof Response) return caller
  const db = adminDb()
  if (!db) return json({ error: 'not-configured' }, 503)
  const body = (await readJson(request)) as { uid?: unknown } | null
  const to = body?.uid
  if (typeof to !== 'string' || !UID.test(to) || to === caller.uid) {
    return json({ error: 'bad-request' }, 400)
  }
  // Only friends: otherwise anybody could write into anybody's notifications.
  const friendship = await db.collection('friendships').doc(pairId(caller.uid, to)).get()
  if (!friendship.exists) return json({ error: 'forbidden' }, 403)
  const invited = await roomOf(env, id).invite(caller.uid, to, await cardOf(db, to))
  if (typeof invited === 'string') {
    return json({ error: invited }, { gone: 404, forbidden: 403, 'too-many': 429 }[invited])
  }

  // One notice per room and person: a reminder makes it new again instead of adding another.
  await db.collection('notifications').doc(`${id}_${to}`).set({
    toUid: to,
    type: 'room',
    roomId: id,
    targetTitle: invited.title,
    fromUid: caller.uid,
    fromName: invited.name,
    createdAt: new Date(),
    readAt: null,
  })
  const vapid = readVapid()
  if (vapid) {
    const { docs } = await db.collection(SUBSCRIPTIONS).where('uid', '==', to).limit(10).get()
    const { name: from, title, again } = invited
    await deliver(
      docs,
      vapid,
      (locale) => roomMessage(locale, { from, title, id, again }),
      INVITE_TTL_S,
    )
  }
  return json({ ok: true })
}

export class RoomObject extends DurableObject<RoomEnv> {
  private readonly room: Room

  constructor(ctx: DurableObjectState, env: RoomEnv) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
    this.room = new Room(ctx, () => Date.now())
  }

  async fetch(request: Request): Promise<Response> {
    const uid = request.headers.get(UID_HEADER)
    const card = request.headers.get(CARD_HEADER)
    if (!uid || !card) return json({ error: 'bad-request' }, 400)
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    await this.room.opened(uid, JSON.parse(decodeURIComponent(card)) as RoomCard, server)
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': ROOM_PROTOCOL },
    } as ResponseInit)
  }

  async webSocketMessage(socket: Socket, data: unknown) {
    await this.room.message(socket, data)
  }

  async webSocketClose(socket: Socket, code: number) {
    // Completes the closing handshake; these codes may not be sent.
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) socket.close(code)
    else socket.close()
    await this.room.closed(socket)
  }

  async webSocketError(socket: Socket) {
    await this.room.closed(socket)
  }

  async alarm() {
    await this.room.alarm()
  }

  // Called by this file only.
  async create(room: NewRoom) {
    await this.room.create(room)
  }
  async peek(uid: string) {
    return this.room.peek(uid)
  }
  async invite(from: string, to: string, card: RoomCard) {
    return this.room.invite(from, to, card)
  }
}
