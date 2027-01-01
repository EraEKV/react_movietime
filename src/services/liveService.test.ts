import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LiveClient } from './liveService'

class FakeSocket {
  readyState = 0
  sent: string[] = []
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  /** Answers pings, as Cloudflare does by itself. */
  answers = false
  send = (text: string) => {
    this.sent.push(text)
    if (text === 'ping' && this.answers) setTimeout(() => this.say('pong'), 50)
  }
  close = () => void (this.readyState = 3)
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  say(message: unknown) {
    this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) })
  }
  /** The server or the network ends it. */
  break() {
    this.readyState = 3
    this.onclose?.()
  }
}

let sockets: FakeSocket[]
let client: LiveClient
let visibility: DocumentVisibilityState
const open = vi.fn()
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
const show = (state: DocumentVisibilityState) => {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}
const online = (at: number) => ({ online: true, at })

async function connected(people = {}) {
  client.start()
  await settle()
  const socket = sockets.at(-1)!
  socket.open()
  socket.say('pong')
  socket.say({ type: 'friends', people })
  return socket
}

describe('LiveClient', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sockets = []
    visibility = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
    open.mockReset().mockImplementation(() => {
      const socket = new FakeSocket()
      sockets.push(socket)
      return socket
    })
    client = new LiveClient({ url: () => 'ws://x/api/live', token: async () => 'token', open })
  })
  afterEach(() => {
    client.stop()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('keeps the token out of the address', async () => {
    await connected()
    expect(open).toHaveBeenCalledExactlyOnceWith('ws://x/api/live', ['movietime.live', 'token'])
  })

  it('follows the news, and an older one never wins', async () => {
    const socket = await connected({ dana: online(5) })
    expect(client.getPeople()).toEqual({ dana: online(5) })
    socket.say({ type: 'status', uid: 'dana', status: { online: false, at: 9 } })
    socket.say({ type: 'status', uid: 'dana', status: online(7) })
    socket.say({ type: 'something-new' })
    socket.say('{broken')
    expect(client.getPeople()).toEqual({ dana: { online: false, at: 9 } })
    socket.say({ type: 'gone', uid: 'dana' })
    expect(client.getPeople()).toEqual({})
  })

  it('comes back after a break and forgets only when that takes long', async () => {
    const socket = await connected({ dana: online(5) })
    socket.break()
    await settle(1000)
    expect(sockets).toHaveLength(2)
    expect(client.getPeople()).toEqual({ dana: online(5) })
    for (let i = 0; i < 6; i++) {
      sockets.at(-1)!.break()
      await settle(10_000)
    }
    expect(client.getPeople()).toBeNull()
  })

  it('waits longer and longer while the server is away', async () => {
    client.start()
    await settle()
    for (let minute = 0; minute < 60; minute++) {
      if (sockets.at(-1)!.readyState === 0) sockets.at(-1)!.break()
      await settle(60_000)
    }
    expect(sockets.length).toBeLessThan(30)
  })

  it('drops a connection that stopped answering', async () => {
    const socket = await connected()
    await settle(30_000)
    expect(socket.sent.at(-1)).toBe('ping')
    await settle(10_000)
    expect(socket.readyState).toBe(3)
    await settle(1000)
    expect(sockets).toHaveLength(2)
  })

  it('stays for a short look at another tab, leaves after a minute, returns at once', async () => {
    const socket = await connected()
    socket.answers = true
    show('hidden')
    await settle(10_000)
    show('visible')
    expect(sockets).toHaveLength(1)
    show('hidden')
    await settle(61_000)
    expect(socket.readyState).toBe(3)
    await settle(600_000)
    expect(sockets).toHaveLength(1)
    show('visible')
    await settle()
    expect(sockets).toHaveLength(2)
  })

  it('tells about changed friendships, not about the first list', async () => {
    client.friendsAre('dana')
    const socket = await connected()
    await settle(5000)
    expect(socket.sent).toEqual(['ping'])
    client.friendsAre('aru,dana')
    await settle(5000)
    expect(socket.sent.at(-1)).toBe('{"type":"friends-changed"}')
  })

  it('is silent after signing out', async () => {
    const socket = await connected({ dana: online(5) })
    client.stop()
    expect(socket.readyState).toBe(3)
    expect(client.getPeople()).toBeNull()
    await settle(600_000)
    expect(sockets).toHaveLength(1)
  })
})
