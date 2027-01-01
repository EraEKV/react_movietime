import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Field } from './firebase.js'
import { friendshipBacks, resolveFriendPush } from './friendPush.js'
import { FRESH_MS } from './suggestion.js'

const NOW = Date.parse('2027-01-05T20:00:00Z')
const t = (ms: number): Field => ({ timestampValue: new Date(ms).toISOString() })
const s = (stringValue: string): Field => ({ stringValue })
const pair = (close: string[], ago = 1000, created = ago) => ({
  close: { arrayValue: { values: close.map(s) } },
  createdAt: t(NOW - created),
  updatedAt: t(NOW - ago),
})

describe('friendshipBacks', () => {
  it('tells about a new friendship only right after it was made', () => {
    expect(friendshipBacks('accepted', 'me', pair([]), NOW)).toBe(true)
    expect(friendshipBacks('accepted', 'me', pair([], 0, FRESH_MS + 1), NOW)).toBe(false)
    expect(friendshipBacks('accepted', 'me', {}, NOW)).toBe(false)
  })

  it('tells about closeness only what the caller really did', () => {
    expect(friendshipBacks('close', 'me', pair(['me']), NOW)).toBe(true)
    expect(friendshipBacks('close', 'me', pair(['you']), NOW)).toBe(false)
    expect(friendshipBacks('closeBoth', 'me', pair(['me']), NOW)).toBe(false)
    expect(friendshipBacks('closeBoth', 'me', pair(['you', 'me']), NOW)).toBe(true)
    expect(friendshipBacks('closeBoth', 'me', pair(['you', 'me'], FRESH_MS + 1), NOW)).toBe(false)
  })
})

describe('resolveFriendPush', () => {
  const token = `${'a'.repeat(20)}.${'b'.repeat(20)}.${'c'.repeat(20)}`
  const request = new Request('https://m.test/api/push-notify', {
    headers: { authorization: `Bearer ${token}` },
  })
  const answer = (doc: object | null) =>
    vi.fn((url: string) =>
      Promise.resolve(
        url.includes('accounts:lookup')
          ? Response.json({ users: [{ localId: 'me', email: 'me@x.com', emailVerified: true }] })
          : doc
            ? Response.json(doc)
            : new Response('', { status: 403 }),
      ),
    )
  beforeEach(() => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'k')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'p')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('reads the request with the caller’s token and addresses its email', async () => {
    const fetch = answer({ fields: { fromName: s('Dana'), createdAt: t(Date.now()) } })
    vi.stubGlobal('fetch', fetch)
    const push = await resolveFriendPush(request, { event: 'request', email: 'Bek+1@x.com' })
    expect(push).toEqual({ kind: 'request', to: { email: 'bek+1@x.com' }, from: 'Dana' })
    expect(fetch.mock.calls[1]?.[0]).toContain('/friendRequests/me_bek%2B1%40x.com')
  })

  it('addresses a request from the Users page by uid', async () => {
    const fetch = answer({ fields: { fromName: s('Dana'), createdAt: t(Date.now()) } })
    vi.stubGlobal('fetch', fetch)
    const push = await resolveFriendPush(request, { event: 'request', uid: 'you' })
    expect(push).toEqual({ kind: 'request', to: { uid: 'you' }, from: 'Dana' })
    expect(fetch.mock.calls[1]?.[0]).toContain('/friendRequests/me_you')
  })

  it('refuses what no document backs, and junk', async () => {
    vi.stubGlobal('fetch', answer(null))
    const status = async (input: object) =>
      ((await resolveFriendPush(request, input)) as Response).status
    expect(await status({ event: 'request', email: 'bek@x.com' })).toBe(403)
    expect(await status({ event: 'accepted', uid: 'you' })).toBe(403)
    expect(await status({ event: 'accepted', uid: '../users/you' })).toBe(400)
    expect(await status({ event: 'hello', uid: 'you' })).toBe(400)
  })
})
