import type { FriendEvent } from './friends'
import type { MemberRole, SharedCollection } from './sharing'

interface NoticeBase {
  id: string
  fromName: string
  /** ISO string. */
  createdAt: string
  read: boolean
}

interface NotificationBase extends NoticeBase {
  collection: SharedCollection
  targetId: string
  /** The list or plan name when the notification was written. */
  targetTitle: string
}

/** "You were given access" (`notifications/{id}`, docs/DATA_MODEL.md), addressed by email. */
export interface SharedNotification extends NotificationBase {
  type: 'shared'
  role: MemberRole
}

/**
 * Something about a film suggestion in a movie marathon, addressed by uid: a member's
 * suggestion for the owner (`proposal`), or the owner's answer for its author (`answer`).
 */
export interface SuggestionNotification extends NotificationBase {
  type: 'proposal' | 'answer'
  collection: 'plans'
  /** The suggested film. */
  film: string
  /** Only on an answer. */
  decision: 'accepted' | 'rejected' | null
}

/** About friends: a request (addressed by email or uid), or an answer or a wish to be close (by uid). */
export interface FriendNotification extends NoticeBase {
  type: 'friend'
  event: FriendEvent
  fromUid: string
}

/** A friend invites to a room for watching together; written by the server (worker/rooms.ts). */
export interface RoomNotification extends NoticeBase {
  type: 'room'
  roomId: string
  /** The title, in the friend's language. */
  targetTitle: string
}

/** One in-app notification as the app reads it. */
export type AppNotification =
  SharedNotification | SuggestionNotification | FriendNotification | RoomNotification
