/// <reference lib="webworker" />
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'
import {
  addPlugins,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst } from 'workbox-strategies'

declare const self: ServiceWorkerGlobalScope

const DAY = 24 * 60 * 60

const manifest = self.__WB_MANIFEST
const precached = new Set(
  manifest.map((entry) => `/${typeof entry === 'string' ? entry : entry.url}`),
)

/**
 * The host answers a missing file with the page: status 200, cacheable for a year. That happens
 * to files a deploy has removed, and to new ones while the deploy is still spreading. Stored as
 * a script, such an answer keeps the app from starting, so it must never get into a cache.
 */
async function isRightFile(request: Request, response: Response): Promise<boolean> {
  if (response.status !== 200) return false
  const isPage = response.headers.get('content-type')?.includes('text/html') ?? false
  if (!new URL(request.url).pathname.endsWith('.html')) return !isPage
  // The shell must belong to this very build: every file it starts with is in the precache.
  const files = (await response.clone().text()).match(/\/assets\/[\w.-]+\.(?:js|css)/g) ?? []
  return files.length > 0 && files.every((file) => precached.has(file))
}

const rightFileOnly = {
  // The browser's own cache may hold a wrong answer too: always check with the server.
  requestWillFetch: ({ request }: { request: Request }) =>
    Promise.resolve(
      request.cache === 'default' ? new Request(request, { cache: 'no-cache' }) : request,
    ),
  cacheWillUpdate: async ({ request, response }: { request: Request; response: Response }) =>
    (await isRightFile(request, response)) ? response : null,
}

// Precache: everything the app needs to start (vite.config.ts makes the list). One wrong file
// cancels the install: the device keeps its complete old version and tries again later.
// Dictionaries are requested as /locales/xx/ns.json?v=<build>: the `v` parameter is ignored
// when matching, the precache revision already tracks the build.
addPlugins([rightFileOnly])
cleanupOutdatedCaches()
precacheAndRoute(manifest, { ignoreURLParametersMatching: [/^v$/, /^utm_/, /^fbclid$/] })

// App shell: any navigation is answered with the cached copy of index.html (the router renders
// the page). If even that is unavailable the browser gets /offline from the precache.
// The copy lives in /assets/ because Cloudflare answers page addresses, /index.html included,
// with a bot challenge. The install cannot pass it, and one failed file cancels the whole
// update, so a device would stay on its old version for good (see vite.config.ts).
const shell = createHandlerBoundToURL('/assets/shell.html')
registerRoute(
  new NavigationRoute(
    async (options) => {
      try {
        return await shell(options)
      } catch {
        // The shell itself is missing (e.g. the precache was evicted): send the visitor to the
        // offline route; once the shell is back the router renders OfflinePage there.
        return new URL(options.request.url).pathname === '/offline'
          ? Response.error()
          : Response.redirect('/offline')
      }
    },
    // Firebase auth helper pages, /reset (a redirect to reset.html) and static files with an
    // extension are not routes.
    { denylist: [/^\/__\//, /^\/reset$/, /\/[^/?]+\.[^/]+$/] },
  ),
)

// What the precache leaves out is stored the first time it is used. Both URL kinds are
// versioned (hashed file names; dictionaries carry ?v=<build>), so cache-first never serves
// an outdated file, and old entries just age out.
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/assets/'),
  new CacheFirst({
    cacheName: 'app-files',
    plugins: [
      rightFileOnly,
      new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 30 * DAY, purgeOnQuotaError: true }),
    ],
  }),
)
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/locales/'),
  new CacheFirst({
    cacheName: 'app-dictionaries',
    plugins: [
      rightFileOnly,
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 30 * DAY, purgeOnQuotaError: true }),
    ],
  }),
)

// TMDB API: the network wins, so data stays fresh; when it fails the last answer (up to a
// day old) is served. The timeout makes a flaky connection fall back quickly.
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/tmdb/'),
  new NetworkFirst({
    cacheName: 'tmdb-api',
    networkTimeoutSeconds: 5,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: DAY, purgeOnQuotaError: true }),
    ],
  }),
)

// Posters and backdrops never change under the same URL: cache first. An <img> asks without CORS,
// and a browser can't tell the size of such an answer: Chrome counts about 7 MB for each, so 300
// small posters looked like 2 GB. TMDB allows CORS, so the worker asks with it. `reload`: TMDB
// names the permission only when asked for it, and the browser's own cache may hold an answer
// from before.
registerRoute(
  ({ url }) => url.hostname === 'image.tmdb.org',
  new CacheFirst({
    cacheName: 'tmdb-posters',
    fetchOptions: { mode: 'cors', credentials: 'omit', cache: 'reload' },
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 30 * DAY, purgeOnQuotaError: true }),
      // A network that drops the permission: the picture is shown anyway, only not stored.
      { handlerDidError: ({ request }) => fetch(request) },
    ],
  }),
)

// A new worker takes over by itself. It must not wait for a message from the page: when the old
// version cannot start, nobody would send it and the device would stay broken for good. An open
// page is not reloaded; if it then needs a file that is gone, src/shared/lib/staleApp.ts does it.
self.addEventListener('install', () => void self.skipWaiting())
self.addEventListener('activate', (event) => {
  // Caches of the versions that could store a page as a script, and of posters without a size.
  const old = ['app-chunks', 'dictionaries', 'tmdb-images'].map((name) => caches.delete(name))
  event.waitUntil(Promise.all([self.clients.claim(), ...old]))
})

// Web Push (api/push-notify). The payload is JSON: { title, body, url, tag }. `tag` makes a
// newer notice about the same list replace the older one instead of stacking.
interface PushPayload {
  title?: string
  body?: string
  url?: string
  tag?: string
  /** Sound and vibration also when it replaces an older one. */
  renotify?: boolean
}

self.addEventListener('push', (event) => {
  let payload: PushPayload
  try {
    payload = (event.data?.json() ?? {}) as PushPayload
  } catch {
    payload = { title: event.data?.text() }
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Movietime', {
      body: payload.body,
      tag: payload.tag,
      // Not allowed without a tag.
      renotify: Boolean(payload.tag && payload.renotify),
      icon: '/icons/icon-192.png',
      data: { url: payload.url || '/' },
      // TypeScript doesn't know `renotify`.
    } as NotificationOptions),
  )
})

// A tap opens the list: reuse an open window of the app when there is one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(
    (event.notification.data as { url?: string })?.url || '/',
    self.location.origin,
  )
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((w) => new URL(w.url).origin === target.origin)
      if (open) {
        await open.focus()
        if ('navigate' in open) await open.navigate(target.href)
      } else {
        await self.clients.openWindow(target.href)
      }
    })(),
  )
})
