import { describe, expect, it } from 'vitest'
import type { Friend, FriendRequest, Friendship, Presence } from '../types/friends'
import {
  byPresence,
  closenessOf,
  isInviteCode,
  isOnline,
  pairId,
  presenceLabel,
  relationOf,
  validateFriendEmail,
} from './friends'

const NOW = Date.parse('2027-01-05T20:00:00Z')
const seen = (ago: number, active = true): Presence => ({ active, seenAt: NOW - ago })

it('gives a pair one id, whoever asks', () => {
  expect(pairId('b', 'a')).toBe('a_b')
  expect(pairId('a', 'b')).toBe('a_b')
})

it('is close only when both asked', () => {
  expect(closenessOf([], 'me', 'you')).toBe('none')
  expect(closenessOf(['me'], 'me', 'you')).toBe('asked')
  expect(closenessOf(['you'], 'me', 'you')).toBe('invited')
  expect(closenessOf(['you', 'me'], 'me', 'you')).toBe('close')
})

describe('presence', () => {
  it('is online only while the connection says so', () => {
    expect(isOnline(seen(1000))).toBe(true)
    expect(isOnline(seen(1000, false))).toBe(false)
    expect(isOnline(null)).toBe(false)
    expect(isOnline(undefined)).toBe(false)
  })

  it('says when someone was last seen', () => {
    expect(presenceLabel(seen(1000), NOW)).toBe('Online')
    expect(presenceLabel(seen(10 * 60_000, false), NOW)).toBe('Last seen 10 minutes ago')
    expect(presenceLabel(seen(1000, false), NOW)).toBe('Was online just now')
    expect(presenceLabel(null, NOW)).toBe('Not seen online yet')
    expect(presenceLabel(undefined, NOW).trim()).toBe('')
  })

  it('sorts people online first, then by name', () => {
    const friend = (name: string, presence: Presence | null): Friend => ({
      id: name,
      uid: name,
      closeness: 'none',
      createdAt: '',
      card: { name, photoURL: null, avatar: null },
      presence,
    })
    const people = [friend('Bek', null), friend('Aru', seen(0, false)), friend('Dana', seen(0))]
    expect(people.toSorted(byPresence).map((f) => f.uid)).toEqual(['Dana', 'Aru', 'Bek'])
  })
})

it('tells what a person on the Users page is to me', () => {
  const known = {
    friendships: [{ uid: 'aru' }] as Friendship[],
    incoming: [{ fromUid: 'bek' }, { fromUid: 'aru' }] as FriendRequest[],
    outgoing: [{ toUid: 'dana' }, { toUid: '' }] as FriendRequest[],
  }
  const relations = ['aru', 'bek', 'dana', 'someone'].map((uid) => relationOf(uid, known))
  expect(relations).toEqual(['friend', 'incoming', 'outgoing', 'none'])
})

it('checks the email before a request is sent', () => {
  const sent = [{ toEmail: 'dana@example.com' }] as FriendRequest[]
  const check = (email: string) => validateFriendEmail(email, 'Me@example.com', sent)
  expect(check('')).toMatch(/Enter your friend/)
  expect(check('dana')).toMatch(/full email/)
  expect(check('me@Example.com')).toMatch(/your own/)
  expect(check(' DANA@example.com ')).toMatch(/already/)
  expect(check('bek@example.com')).toBeNull()
})

it('accepts only whole invite codes', () => {
  expect(isInviteCode('a'.repeat(32))).toBe(true)
  expect(isInviteCode('a'.repeat(31))).toBe(false)
  expect(isInviteCode('a/'.repeat(16))).toBe(false)
  expect(isInviteCode(undefined)).toBe(false)
})
