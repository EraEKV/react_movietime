import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => ({
  isSupported: vi.fn(() => Promise.resolve(true)),
  initializeAnalytics: vi.fn(() => ({})),
  setDefaultEventParameters: vi.fn(),
  logEvent: vi.fn(),
}))
vi.mock('firebase/analytics', () => sdk)
vi.mock('./firebase', () => ({ app: {} }))
// The test page can't move to another host, so the host check answers for it.
const site = vi.hoisted(() => ({ live: true }))
vi.mock('../utils/authDomain', () => ({ isOwnDomain: () => site.live }))

/** The service decides once, when it loads, whether it may count anything. */
async function start(live: boolean) {
  site.live = live
  vi.resetModules()
  vi.stubEnv('PROD', true)
  vi.stubEnv('VITE_FIREBASE_MEASUREMENT_ID', 'G-TEST')
  return import('./analytics')
}
const sent = () => sdk.logEvent.mock.calls.map((call: unknown[]) => call.slice(1))

beforeEach(() => sdk.logEvent.mockClear())
afterEach(() => vi.unstubAllEnvs())

it('sends pages with their group and a clean address, and events by their key', async () => {
  const { aboutTitle, track, trackPage } = await start(true)
  trackPage('/lists/aB3xSecret', '?email=dan@example.com')
  await vi.waitFor(() => expect(sent()).toHaveLength(1))
  track('watch', aboutTitle('tv_1396'))
  await vi.waitFor(() => expect(sent()).toHaveLength(2))

  expect(sent()).toEqual([
    [
      'page_view',
      expect.objectContaining({
        page_location: `${location.origin}/lists/id`,
        content_group: 'lists',
      }),
    ],
    ['watch', { content_type: 'tv', content_id: 'tv_1396' }],
  ])
  expect(JSON.stringify(sent())).not.toMatch(/Secret|example\.com/)
})

it('counts nothing outside the live site', async () => {
  const { track, trackPage } = await start(false)
  trackPage('/', '')
  track('search')
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(sent()).toEqual([])
})
