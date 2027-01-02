import { isOpenCountry } from '../api/_lib/countries.js'

/**
 * The answer for a visitor from a country the site is closed to, or null to let them in.
 * Cloudflare sets the country from the IP address; a visitor cannot send it. An unknown
 * country is closed too.
 */
export function refuseCountry(request: Request, url: URL): Response | null {
  // `npm run dev:live`. In production the host is never localhost.
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return null
  // Google Calendar and the like read the feed from their own servers, often in the USA.
  // The secret address of the feed protects it.
  if (url.pathname.startsWith('/api/calendar/')) return null
  const country = (request as { cf?: { country?: string } }).cf?.country
  if (isOpenCountry(country)) return null
  return Response.json(
    { error: 'country-closed' },
    { status: 403, headers: { 'Cache-Control': 'no-store' } },
  )
}
