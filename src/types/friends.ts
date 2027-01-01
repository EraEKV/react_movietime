import type { UserAvatar } from '../shared/types/avatar'

/**
 * `friendRequests/{fromUid}_{toEmail}`: waits until the owner of that email answers. Or
 * `{fromUid}_{toUid}`, sent from the Users page: no emails in it, so they are empty here.
 */
export interface FriendRequest {
  id: string
  fromUid: string
  fromName: string
  fromEmail: string
  toEmail: string
  /** Empty for a request to an email. */
  toUid: string
  toName: string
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

/** `directory/{uid}`: someone who chose to be shown on the Users page. */
export interface DirectoryPerson extends PersonCard {
  uid: string
}

/** What somebody on the Users page is to me: decides which button they get. */
export type Relation = 'none' | 'incoming' | 'outgoing' | 'friend'

/** Online status, from the live connection. */
export interface Presence {
  active: boolean
  /** When they came or were last here (ms, the server's clock). */
  seenAt: number
}

/** A friendship joined with the person's card (null until it arrives) and presence. */
export interface Friend extends Friendship {
  card: PersonCard | null
  /** null: never seen online. undefined: unknown, there is no live connection right now. */
  presence: Presence | null | undefined
}

/** `friendInvites/{code}`: a personal link that makes friends at once. */
export interface FriendInvite {
  ownerUid: string
  ownerName: string
}

export type FriendEvent = 'request' | 'accepted' | 'close' | 'closeBoth'
