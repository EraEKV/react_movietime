import { isOpenCountry } from '../../../api/_lib/countries'

/**
 * Whether the site is closed to the visitor's country. Cloudflare answers this address itself,
 * so the question costs no Worker request. Without a clear answer (offline, local development)
 * the app opens; the Worker checks the country of every API call anyway (worker/country.ts).
 */
export async function isCountryClosed(): Promise<boolean> {
  try {
    const response = await fetch('/cdn-cgi/trace', { cache: 'no-store' })
    const country = /^loc=(\w{2})$/m.exec(await response.text())?.[1]
    return country !== undefined && !isOpenCountry(country)
  } catch {
    return false
  }
}
