import {
  arrayRemove,
  arrayUnion,
  deleteField,
  doc,
  FieldPath,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import type { Invitee, MemberRole, SharedCollection, Visibility } from '../types/sharing'
import { isAccount, normalizeEmail, validateInvite } from '../utils/sharing'
import { db } from './firestore'
import { addSharedNotice } from './notificationsService'

// Sharing for lists and plans (docs/DATA_MODEL.md, "Sharing and roles"). Access needs no
// server: the owner writes the friend's email into the document, and the rules
// read the signed-in user's email from the ID token. Every change is one write, so
// `roles` and `memberEmails` can never disagree; adding someone also writes an in-app
// notification in the same batch (notificationsService).

const ref = (collection: SharedCollection, id: string) => doc(db, collection, id)

/**
 * The field path of one member's role. An email contains dots, and in a string path a dot
 * means nesting: "roles.dan@gmail.com" would be roles → "dan@gmail" → "com".
 * FieldPath keeps the whole email as one map key.
 */
const roleField = (member: string) => new FieldPath('roles', member)
const nameField = (uid: string) => new FieldPath('memberNames', uid)

/** Owner only (rules): link on = anyone with the URL can read. */
export function setVisibility(
  collection: SharedCollection,
  id: string,
  visibility: Visibility,
): Promise<void> {
  return updateDoc(ref(collection, id), { visibility, updatedAt: serverTimestamp() })
}

/** Who is inviting to what: the notification text and the rules' ownership check. */
export interface InviteContext {
  ownEmail: string | null
  ownerUid: string
  ownerName: string
  /** Name of the list or plan, shown in the notification. */
  title: string
}

/**
 * Owner only: gives an email or a friend access and leaves a notification. Validates again (the
 * dialog already did) so the service can't be used to share with yourself or with a malformed
 * address. One batch: the access and the notification are written together (the rules accept the
 * notification only together with this change).
 */
export async function addMember(
  collection: SharedCollection,
  id: string,
  roles: Record<string, MemberRole>,
  invitee: Invitee,
  role: MemberRole,
  context: InviteContext,
): Promise<void> {
  if ('email' in invitee) {
    const problem = validateInvite(invitee.email, { ownEmail: context.ownEmail, roles })
    if (problem) throw new Error(problem)
  }
  const key = 'email' in invitee ? normalizeEmail(invitee.email) : invitee.uid
  const batch = writeBatch(db)
  batch.update(
    ref(collection, id),
    roleField(key),
    role,
    // arrayUnion adds the member only if they aren't there yet.
    'memberEmails',
    arrayUnion(key),
    'updatedAt',
    serverTimestamp(),
    ...('uid' in invitee ? [nameField(invitee.uid), invitee.name.slice(0, 80)] : []),
  )
  addSharedNotice(batch, {
    to: 'email' in invitee ? { toEmail: key } : { toUid: key },
    collection,
    targetId: id,
    targetTitle: context.title,
    role,
    fromUid: context.ownerUid,
    fromName: context.ownerName,
  })
  await batch.commit()
}

/** Owner only: editor ⇄ viewer. */
export function changeRole(
  collection: SharedCollection,
  id: string,
  email: string,
  role: MemberRole,
): Promise<void> {
  return updateDoc(ref(collection, id), roleField(email), role, 'updatedAt', serverTimestamp())
}

/** Owner only: takes access away. deleteField() removes the key from the roles map. */
export function removeMember(
  collection: SharedCollection,
  id: string,
  member: string,
): Promise<void> {
  const key = isAccount(member) ? member : normalizeEmail(member)
  return updateDoc(
    ref(collection, id),
    roleField(key),
    deleteField(),
    'memberEmails',
    arrayRemove(key),
    'updatedAt',
    serverTimestamp(),
    ...(isAccount(key) ? [nameField(key), deleteField()] : []),
  )
}

/**
 * A member removes themselves, however they were invited: by email, as a friend, or both. The
 * rules (isLeaving) allow a non-owner to take out only their own email and uid.
 */
export function leave(
  collection: SharedCollection,
  id: string,
  me: { uid: string; email: string },
): Promise<void> {
  const email = normalizeEmail(me.email)
  return updateDoc(
    ref(collection, id),
    roleField(email),
    deleteField(),
    roleField(me.uid),
    deleteField(),
    nameField(me.uid),
    deleteField(),
    'memberEmails',
    arrayRemove(email, me.uid),
    'updatedAt',
    serverTimestamp(),
  )
}
