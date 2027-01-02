import i18n from '../shared/i18n'
// Pure helpers for sharing lists and plans: roles, invite validation, member display.
import type { AuthUser } from '../types/auth'
import type { Member, MemberRole, Shareable, SharedCollection, ShareRole } from '../types/sharing'
import { validateEmail } from '../shared/lib/validation'

/** Same limit as firestore.rules (validSharing): keeps the document and the rules cheap. */
export const MAX_MEMBERS = 20

/** Emails are stored lowercase: rules compare them with `request.auth.token.email.lower()`. */
export const normalizeEmail = (value: string) => value.trim().toLowerCase()

type Viewer = Pick<AuthUser, 'uid' | 'email' | 'emailVerified'> | null

/** The role somebody was invited with, by email or (as a friend) by uid. */
export const memberRoleOf = (
  doc: Pick<Shareable, 'roles'>,
  user: Viewer,
): MemberRole | undefined =>
  user?.emailVerified && user.email
    ? (doc.roles[normalizeEmail(user.email)] ?? doc.roles[user.uid])
    : undefined

/**
 * The current user's role on a shared document, mirroring the rules:
 * owner by uid; editor/viewer by email or uid, but only with a verified email (rules check
 * `email_verified`, so an unverified member is treated as a stranger); anyone else is a
 * link visitor when the link is on. `null` = no access.
 */
export function roleOf(doc: Shareable, user: Viewer): ShareRole | null {
  if (user && doc.ownerUid === user.uid) return 'owner'
  const memberRole = memberRoleOf(doc, user)
  if (memberRole) return memberRole
  return doc.visibility === 'link' ? 'link' : null
}

/**
 * The role on a document the server has just let this user read. Readable without a role of
 * its own means a close friend's: only the rules know about friendships.
 */
export const readerRole = (doc: Shareable, user: Viewer): ShareRole | null =>
  roleOf(doc, user) ?? (user?.emailVerified ? 'friend' : null)

/** Opened by a link or through a friendship: looks, and isn't one of the document's people. */
export const isVisitor = (role: ShareRole | null) => role === 'link' || role === 'friend'

/** A member invited as a friend is stored by uid; an address always has an "@". */
export const isAccount = (key: string) => !key.includes('@')

/** Members sorted for display: editors first, then by name. */
export function membersOf(doc: Pick<Shareable, 'roles' | 'memberNames'>): Member[] {
  return Object.entries(doc.roles)
    .map(([email, role]) => ({
      email,
      role,
      name: isAccount(email)
        ? (doc.memberNames?.[email] ?? i18n.t('ui.friend'))
        : memberName(email),
    }))
    .toSorted((a, b) =>
      a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'editor' ? -1 : 1,
    )
}

/** The members other than this user. */
export const othersIn = (
  doc: Pick<Shareable, 'roles' | 'memberNames'>,
  user: { uid: string; email: string | null } | null,
): Member[] =>
  membersOf(doc).filter(
    (member) =>
      member.email !== user?.uid && member.email !== (user?.email && normalizeEmail(user.email)),
  )

/**
 * Checks an invite before it is sent. Returns the error sentence, or null when it's fine.
 * The rules can't tell whether an email is real, so this is about obvious mistakes.
 */
export function validateInvite(
  raw: string,
  { ownEmail, roles }: { ownEmail: string | null; roles: Record<string, MemberRole> },
): string | null {
  const email = normalizeEmail(raw)
  if (!email) return i18n.t('sharing:invite.enterEmail')
  if (validateEmail(email)) return i18n.t('sharing:invite.fullEmail')
  if (ownEmail && email === normalizeEmail(ownEmail)) return i18n.t('sharing:invite.ownEmail')
  if (roles[email]) return i18n.t('sharing:invite.already')
  if (Object.keys(roles).length >= MAX_MEMBERS) {
    return i18n.t('sharing:invite.max', { count: MAX_MEMBERS })
  }
  return null
}

/** Only emails are stored for members, so the part before "@" stands in for a name. */
export const memberName = (email: string) => email.split('@')[0] || email

/** App path of a shared document; the page there decides what the visitor can do. */
export const sharePath = (collection: SharedCollection, id: string) =>
  collection === 'lists' ? `/lists/${id}` : `/planner/${id}`

/** Full URL to send to a friend. */
export const shareUrl = (collection: SharedCollection, id: string) =>
  new URL(sharePath(collection, id), window.location.origin).href

export const roleLabel = (role: MemberRole): string => i18n.t(`role.${role}`)
