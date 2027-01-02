import type { Analytics } from 'firebase/analytics'
import type * as AnalyticsSdk from 'firebase/analytics'
import type { MediaKey, MediaType } from '../types/media'
import { isOwnDomain } from '../utils/authDomain'
import { analyticsPath, analyticsUrl, contentGroup } from '../utils/analyticsPath'

// Google Analytics through Firebase. Only on the production site, never in development or tests,
// and not for people whose browser asks not to be tracked (Global Privacy Control). It knows
// neither the account nor the email. The SDK is its own chunk, loaded after the page.

interface Title {
  content_type: MediaType
  content_id: MediaKey
}

/**
 * What is counted besides page views. Nothing written by users, and no titles from a person's
 * library: the About page promises that. `content_type`, `content_id` and `method` are
 * Google's own names, so reports show them without any setup.
 */
interface Events {
  /** "Watch" was pressed: the choice of an episode and a player opens. */
  open_picker: Title
  /** A video has been playing for half a minute. */
  watch: Title
  /** Watched to the end. */
  finish: Title
  next_episode: Title
  watch_on_tv: Title
  tv_linked: undefined
  open_room: Title
  join_room: undefined
  /** The introduction was watched to the end, or left earlier. */
  intro_done: undefined
  intro_skip: undefined
  add_to_library: { content_type: MediaType }
  rate: { content_type: MediaType }
  search: undefined
  mood_search: undefined
  create_list: undefined
  create_plan: { content_type: string }
  sign_up: { method: 'email' }
  login: { method: 'email' | 'google' }
}

const enabled =
  import.meta.env.PROD &&
  Boolean(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) &&
  typeof location !== 'undefined' &&
  isOwnDomain(location.hostname) &&
  (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl !== true

type Sdk = typeof AnalyticsSdk
let loading: Promise<{ sdk: Sdk; analytics: Analytics } | null> | undefined

async function load() {
  const [sdk, { app }] = await Promise.all([import('firebase/analytics'), import('./firebase')])
  if (!(await sdk.isSupported())) return null
  // The config itself sends nothing; the SDK applies the cleaned address from trackPage() next.
  const analytics = sdk.initializeAnalytics(app, {
    config: {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    },
  })
  return { sdk, analytics }
}

/** Analytics must never break the app: a blocked script or a failed import is ignored. */
function send(name: string, params?: object) {
  loading ??= load().catch(() => null)
  void loading.then((ready) => ready?.sdk.logEvent(ready.analytics, name, { ...params }))
}

let previous: string | undefined

export function trackPage(pathname: string, search: string) {
  if (!enabled) return
  const page = {
    page_location: analyticsUrl(location.origin, pathname, search),
    page_title: analyticsPath(pathname),
    // "movie", "series", "planner"…: reports can add up the pages of one kind.
    content_group: contentGroup(pathname),
    // Coming from our own page after a reload would carry its full address.
    page_referrer:
      previous ?? (document.referrer.startsWith(location.origin) ? '' : document.referrer),
  }
  previous = page.page_location
  void import('firebase/analytics')
    .then((sdk) => {
      // For the events Google adds by itself (scroll, engagement).
      sdk.setDefaultEventParameters(page)
      send('page_view', page)
    })
    .catch(() => {})
}

/** The fields of a title, from its key: "tv_1396". */
export const aboutTitle = (key: MediaKey): Title => ({
  content_type: key.startsWith('tv') ? 'tv' : 'movie',
  content_id: key,
})

export function track<Name extends keyof Events>(
  name: Name,
  ...[params]: Events[Name] extends undefined ? [] : [Events[Name]]
) {
  if (enabled) send(name, params)
}
