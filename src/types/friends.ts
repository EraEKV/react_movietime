import type { UserAvatar } from '../shared/types/avatar'

/** `friendRequests/{fromUid}_{toEmail}`: waits until the owner of that email answers. */
export interface FriendRequest {
  id: string
  fromUid: string
  fromName: string
  fromEmail: string
  toEmail: string
  createdAt: string
}

/**
 * How close two friends are, as the current user sees it. Close friends see everything of
 * each other, so it takes both: `asked` = I wait for their answer, `invited` = they wait for
 * mine.
 */
export type Closeness = 'none' | 'asked' | 'invited' | 'close'

/** `friendships/{uid}_{uid}`, from the current user's side. */
export interface Friendship {
  id: string
  /** The other person. */
  uid: string
  closeness: Closeness
  createdAt: string
}

/** `people/{uid}`: what friends may see of an account. */
export interface PersonCard {
  name: string
  photoURL: string | null
  avatar: UserAvatar | null
}

/** `presence/{uid}`. */
export interface Presence {
  active: boolean
  /** When the app was last on screen (ms). */
  seenAt: number
}

/** A friendship joined with the person's card and presence (null until they arrive). */
export interface Friend extends Friendship {
  card: PersonCard | null
  presence: Presence | null
}

/** `friendInvites/{code}`: a personal link that makes friends at once. */
export interface FriendInvite {
  ownerUid: string
  ownerName: string
}

export type FriendEvent = 'request' | 'accepted' | 'close' | 'closeBoth'
