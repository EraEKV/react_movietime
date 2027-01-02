import { describe, expect, it } from 'vitest'
import type { Shareable } from '../types/sharing'
import { membersOf, othersIn, roleOf } from './sharing'

const plan: Shareable = {
  id: 'p',
  ownerUid: 'owner',
  ownerName: 'Erasyl',
  visibility: 'private',
  roles: { 'aidar@x.kz': 'viewer', dana123: 'editor', gone456: 'viewer' },
  memberEmails: ['aidar@x.kz', 'dana123', 'gone456'],
  memberNames: { dana123: 'Dana' },
}
const dana = { uid: 'dana123', email: 'Dana@x.kz', emailVerified: true }

describe('members invited by email and as friends', () => {
  it('have names, and never show an account id', () => {
    expect(membersOf(plan).map((m) => m.name)).toEqual(['Dana', 'aidar', 'Friend'])
  })

  it('get their role by account too, but only with a verified email', () => {
    expect(roleOf(plan, dana)).toBe('editor')
    expect(roleOf(plan, { ...dana, emailVerified: false })).toBeNull()
    expect(roleOf(plan, { uid: 'x', email: 'aidar@x.kz', emailVerified: true })).toBe('viewer')
  })

  it('are listed without the person who looks', () => {
    expect(othersIn(plan, dana).map((m) => m.email)).toEqual(['aidar@x.kz', 'gone456'])
  })
})
