import type * as SharingService from '../services/sharingService'
import type { MemberRole, Shareable, SharedCollection, Visibility } from '../types/sharing'
import i18n from '../shared/i18n'
import { EMAILS_ENABLED } from '../utils/emailsEnabled'
import { inviteUrl } from '../utils/invite'
import { shareUrl } from '../utils/sharing'
import { useAuth } from './useAuth'

/** Loaded on first use, like the lists service: keeps Firestore out of the main chunk. */
const loadSharingService = (): Promise<typeof SharingService> =>
  import('../services/sharingService')

/**
 * Push to the member's browsers. A courtesy like the emails: the access is already saved,
 * so a missing server setup or an offline moment is only logged.
 */
function notifyPush(
  collection: SharedCollection,
  id: string,
  email: string,
  kind: 'shared' | 'role',
) {
  void import('../services/mailService')
    .then(({ sendPushNotice }) => sendPushNotice(collection, id, email, kind))
    .catch((error: unknown) => console.warn('Could not send the push notice', error))
}

/**
 * Sharing actions for one list or plan, bound to the signed-in user. Written for both
 * collections; only lists have a UI so far. Each action resolves when the server accepts
 * the write and rejects with the Firestore error (permission-denied, offline…).
 */
export function useSharing(collection: SharedCollection, shared: Shareable | null, title: string) {
  const { user } = useAuth()
  const ownEmail = user?.email ?? null
  // `null` while the page is still loading: hooks can't be called after an early return.
  const id = shared?.id ?? ''
  const roles = shared?.roles ?? {}

  return {
    url: shareUrl(collection, id),
    inviteLink: (email: string) => inviteUrl(collection, id, email),
    setVisibility: async (visibility: Visibility) =>
      (await loadSharingService()).setVisibility(collection, id, visibility),
    invite: async (email: string, role: MemberRole) => {
      await (
        await loadSharingService()
      ).addMember(collection, id, roles, email, role, {
        ownEmail,
        ownerUid: shared?.ownerUid ?? '',
        ownerName: shared?.ownerName ?? '',
        title,
      })
      notifyPush(collection, id, email, 'shared')
    },
    /** Undefined while emails are off, which hides the button in the dialog. */
    sendInviteEmail: EMAILS_ENABLED
      ? async (email: string) => {
          const { sendInviteEmail } = await import('../services/mailService')
          return sendInviteEmail(collection, id, email, i18n.language)
        }
      : undefined,
    changeRole: async (email: string, role: MemberRole) => {
      await (await loadSharingService()).changeRole(collection, id, email, role)
      notifyPush(collection, id, email, 'role')
      if (!EMAILS_ENABLED) return
      // The mail is a courtesy: the role is already saved, so a failure is not an error.
      void import('../services/mailService')
        .then(({ sendRoleChangeEmail }) =>
          sendRoleChangeEmail(collection, id, email, i18n.language),
        )
        .catch((error: unknown) => console.warn('Could not send the role email', error))
    },
    remove: async (email: string) =>
      (await loadSharingService()).removeMember(collection, id, email),
    leave: async () => {
      if (!ownEmail) throw new Error('Sign in to leave.')
      return (await loadSharingService()).leave(collection, id, ownEmail)
    },
  }
}
