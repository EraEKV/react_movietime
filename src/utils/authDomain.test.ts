import { describe, expect, it } from 'vitest'
import { resolveAuthDomain } from './authDomain'

const CONFIGURED = 'movietime-c83d7.firebaseapp.com'

describe('resolveAuthDomain', () => {
  it('uses the page host on the production domain, whatever the build says', () => {
    expect(
      resolveAuthDomain(CONFIGURED, {
        hostname: 'react-movietime.kokenaoerasyl.workers.dev',
        host: 'react-movietime.kokenaoerasyl.workers.dev',
      }),
    ).toBe('react-movietime.kokenaoerasyl.workers.dev')
    expect(
      resolveAuthDomain(undefined, {
        hostname: 'react-movietime.kokenaoerasyl.workers.dev',
        host: 'react-movietime.kokenaoerasyl.workers.dev',
      }),
    ).toBe('react-movietime.kokenaoerasyl.workers.dev')
  })

  it('keeps the configured domain on localhost and other hosts', () => {
    for (const host of [
      'localhost:5173',
      'preview-react-movietime.kokenaoerasyl.workers.dev',
      'www.example.com',
    ]) {
      expect(resolveAuthDomain(CONFIGURED, { hostname: host.split(':')[0] ?? host, host })).toBe(
        CONFIGURED,
      )
    }
  })

  it('keeps the configured domain when there is no page (tests, tooling)', () => {
    expect(resolveAuthDomain(CONFIGURED, undefined)).toBe(CONFIGURED)
  })
})
