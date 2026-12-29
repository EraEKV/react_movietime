import type { Analytics } from 'firebase/analytics'
import type * as AnalyticsSdk from 'firebase/analytics'
import type { MediaKey } from '../types/media'
import { isOwnDomain } from '../utils/authDomain'
import { analyticsPath, analyticsUrl } from '../utils/analyticsPath'

// Google Analytics through Firebase. Only on the production site, never in development or tests,
// and not for people whose browser asks not to be tracked (Global Privacy Control). It knows
// neither the account nor the email. The SDK is its own chunk, loaded after the page.

/** What is counted besides page views. No names or texts written by users. */
interface Events {
  watch: { content_id: MediaKey }
  watch_on_tv: { content_id: MediaKey }
  tv_linked: undefined
  sign_up: { method: 'email' }
  create_plan: { kind: string }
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

export function track<Name extends keyof Events>(
  name: Name,
  ...[params]: Events[Name] extends undefined ? [] : [Events[Name]]
) {
  if (enabled) send(name, params)
}
