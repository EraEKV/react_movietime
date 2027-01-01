// The live connection: what the browser and the Worker say to each other over one WebSocket
// (worker/person.ts answers, src/services/liveService.ts asks). Every message is JSON with a
// `type`; a side ignores types it doesn't know, so new ones can be added without breaking an
// open older page.

/** The address of the connection. */
export const LIVE_PATH = '/api/live'

/**
 * Sent as the WebSocket subprotocol, followed by the Firebase token: a browser can set no other
 * header on a WebSocket, and a token in the address would end up in logs.
 */
export const LIVE_PROTOCOL = 'movietime.live'

/** Plain text, not JSON: Cloudflare answers it without waking the object. */
export const PING = 'ping'
export const PONG = 'pong'

export interface LiveStatus {
  online: boolean
  /** When that began, ms: online since, or last seen. 0 = never seen. A newer one wins. */
  at: number
}

export type ServerMessage =
  /** All my friends, right after connecting. */
  | { type: 'friends'; people: Record<string, LiveStatus> }
  /** One friend came, left or became a friend. */
  | { type: 'status'; uid: string; status: LiveStatus }
  /** Not a friend any more. */
  | { type: 'gone'; uid: string }

/** "My friendships have changed": the server reads them again, it doesn't take our word. */
export type ClientMessage = { type: 'friends-changed' }
