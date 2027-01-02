import { describe, expect, it } from 'vitest'
import { refuseCountry } from './country'

const origin = 'https://react-movietime.kokenaoerasyl.workers.dev'
const visit = (country?: string, address = `${origin}/api/tmdb/movie/550`) =>
  refuseCountry(
    Object.assign(new Request(address, { headers: { 'CF-IPCountry': 'KZ' } }), {
      cf: { country },
    }),
    new URL(address),
  )

describe('refuseCountry', () => {
  it('lets Kazakhstan and Belgium in', () => {
    expect(visit('KZ')).toBeNull()
    expect(visit('BE')).toBeNull()
  })

  it('refuses other countries, Tor and an unknown country, whatever the headers say', () => {
    for (const country of ['US', 'RU', 'T1', undefined]) expect(visit(country)?.status).toBe(403)
  })

  it('leaves the calendar feed and local development open', () => {
    expect(visit('US', `${origin}/api/calendar/abc.ics`)).toBeNull()
    expect(visit(undefined, 'http://localhost:8787/api/live')).toBeNull()
  })
})
