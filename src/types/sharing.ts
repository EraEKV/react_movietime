// Sharing is the same for lists and plans: both documents carry these fields (DATA_MODEL).

/** `link` = anyone with the URL can read (never write). */
export type Visibility = 'private' | 'link'

/** Roles stored on a shared document for members (the owner isn't stored there). */
export type MemberRole = 'editor' | 'viewer'

/**
 * What the current user is on a shared page: decides which actions are shown. `link` and
 * `friend` (a close friend, who sees everything of the owner) only look.
 */
export type ShareRole = 'owner' | MemberRole | 'link' | 'friend'

/** Firestore collections that can be shared. */
export type SharedCollection = 'lists' | 'plans'

/** The sharing part of a list or plan document. */
export interface Shareable {
  id: string
  ownerUid: string
  ownerName: string
  visibility: Visibility
  /** Member → role. The key is an email (lowercase) or a friend's uid. */
  roles: Record<string, MemberRole>
  /** Keys of `roles`, for `array-contains` queries ("Shared with me"). */
  memberEmails: string[]
  /** uid → name, for the friends among the members: their emails are not shown to anybody. */
  memberNames?: Record<string, string>
}

export interface Member {
  /** The key in `roles`: an email or a friend's uid. */
  email: string
  role: MemberRole
  name: string
}

/** Whom to give access: an address, or a friend by account. */
export type Invitee = { email: string } | { uid: string; name: string }
