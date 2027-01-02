import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RoomEntry, RoomServerMessage, RoomView } from '../../api/_lib/room'
import { RoomClient } from './roomService'

class FakeSocket {
  static all: FakeSocket[] = []
  readyState: number = WebSocket.CONNECTING
  sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: (() => void) | null = null
  constructor() {
    FakeSocket.all.push(this)
  }
  send(text: string) {
    this.sent.push(text)
  }
  close() {
    this.readyState = WebSocket.CLOSED
  }
  open() {
    this.readyState = WebSocket.OPEN
    this.onopen?.()
  }
  say(message: RoomServerMessage | 'pong') {
    this.onmessage?.({ data: message === 'pong' ? message : JSON.stringify(message) })
  }
  /** The ids of the questions about the server's clock. */
  get asked() {
    return this.sent.flatMap((text) => {
      const { type, id } =
        text === 'ping' ? {} : (JSON.parse(text) as { type?: string; id?: number })
      return type === 'time' && id ? [id] : []
    })
  }
}

const room = { id: 'r', take: 1 } as RoomView
const line = (id: number, text: string) =>
  ({ id, kind: 'text', uid: 'u', name: 'U', ts: 1, text }) as RoomEntry
const latest = () => FakeSocket.all.at(-1)!
let client: RoomClient

beforeEach(async () => {
  vi.useFakeTimers()
  FakeSocket.all = []
  client = new RoomClient({
    url: () => 'ws://x',
    token: () => Promise.resolve('token'),
    open: () => new FakeSocket() as unknown as WebSocket,
  })
  client.start()
  await vi.advanceTimersByTimeAsync(0)
  latest().open()
  latest().say({ type: 'hello', now: Date.now() + 5000, room, log: [line(1, 'a')] })
})
afterEach(() => {
  client.stop()
  vi.useRealTimers()
})

describe('RoomClient', () => {
  it('adds new lines and replaces changed ones', () => {
    latest().say({ type: 'log', entries: [line(2, 'b'), line(1, 'a!')] })
    const texts = client.getSnapshot().log.map((entry) => entry.kind === 'text' && entry.text)
    expect(texts).toEqual(['a!', 'b'])
  })

  it('learns the server’s clock from the quickest answer', async () => {
    const [first = 0] = latest().asked
    await vi.advanceTimersByTimeAsync(200)
    latest().say({ type: 'time', id: first, now: Date.now() + 5000 - 100 })
    expect(client.now() - Date.now()).toBe(5000)
    // A slow answer knows less.
    await vi.advanceTimersByTimeAsync(300)
    const second = latest().asked[1] ?? 0
    await vi.advanceTimersByTimeAsync(2000)
    latest().say({ type: 'time', id: second, now: Date.now() + 9000 })
    expect(client.now() - Date.now()).toBe(5000)
  })

  it('comes back by itself and keeps showing the room meanwhile', async () => {
    latest().onclose?.()
    expect(client.getSnapshot()).toMatchObject({ status: 'lost', room })
    await vi.advanceTimersByTimeAsync(1000)
    expect(FakeSocket.all).toHaveLength(2)
    latest().open()
    latest().say({ type: 'hello', now: 0, room, log: [] })
    expect(client.getSnapshot().status).toBe('open')
  })

  it('notices a connection that died without a word', async () => {
    latest().say('pong')
    await vi.advanceTimersByTimeAsync(15_000 + 8000)
    expect(client.getSnapshot().status).toBe('lost')
  })

  it('does not come back after a refusal or the end', async () => {
    latest().say({ type: 'closed', reason: 'elsewhere' })
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeSocket.all).toHaveLength(1)
    expect(client.getSnapshot()).toMatchObject({ status: 'closed', reason: 'elsewhere' })
  })

  it('says good-bye when leaving', () => {
    const socket = latest()
    client.leave()
    expect(socket.sent.at(-1)).toBe('{"type":"leave"}')
    expect(socket.readyState).toBe(WebSocket.CLOSED)
  })

  const texts = (socket: FakeSocket) => socket.sent.filter((text) => text.includes('"text"'))

  it('keeps a message until the room has it', () => {
    client.say('u', ' hi ')
    expect(texts(latest())).toEqual(['{"type":"text","text":"hi"}'])
    expect(client.getSnapshot().unsent).toEqual(['hi'])
    // The same words of somebody else are not mine.
    latest().say({ type: 'log', entries: [{ ...line(2, 'hi'), uid: 'other' }] })
    expect(client.getSnapshot().unsent).toEqual(['hi'])
    latest().say({ type: 'log', entries: [line(3, 'hi')] })
    expect(client.getSnapshot().unsent).toEqual([])
  })

  it('sends a message again when the connection was dead', async () => {
    client.say('u', 'a')
    await vi.advanceTimersByTimeAsync(3000 + 1000)
    expect(FakeSocket.all).toHaveLength(2)
    latest().open()
    // The old line with the same words is not this message.
    latest().say({ type: 'hello', now: 0, room, log: [line(1, 'a')] })
    expect(texts(latest())).toHaveLength(1)
  })

  it('does not send twice what arrived before the connection broke', async () => {
    client.say('u', 'b')
    await vi.advanceTimersByTimeAsync(3000 + 1000)
    latest().open()
    latest().say({ type: 'hello', now: 0, room, log: [line(1, 'a'), line(2, 'b')] })
    expect(texts(latest())).toHaveLength(0)
    expect(client.getSnapshot().unsent).toEqual([])
  })

  it('looks at once whether the connection is alive when the page is shown again', async () => {
    latest().say('pong')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(latest().sent.at(-1)).toBe('ping')
    await vi.advanceTimersByTimeAsync(3000)
    expect(client.getSnapshot().status).toBe('lost')
  })
})
