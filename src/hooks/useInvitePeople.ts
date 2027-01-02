import type { Invitee } from '../types/sharing'
import { EMAILS_ENABLED } from '../utils/emailsEnabled'
import { isAccount } from '../utils/sharing'
import i18n from '../shared/i18n'
import { useAuth } from './useAuth'
import { useListAuthor } from './useLists'

/**
 * Invites several people to a plan that has just been created, as editors: they may move
 * evenings too. Returns those it didn't work for; the plan itself is already saved.
 */
export function useInvitePeople() {
  const { user } = useAuth()
  const author = useListAuthor()
  return async (planId: string, title: string, people: Invitee[]): Promise<Invitee[]> => {
    if (!author || people.length === 0) return []
    const { addMember } = await import('../services/sharingService')
    const failed: Invitee[] = []
    // One after another: every invitation changes the same document.
    for (const person of people) {
      try {
        await addMember('plans', planId, {}, person, 'editor', {
          ownEmail: user?.email ?? null,
          ownerUid: author.uid,
          ownerName: author.name,
          title,
        })
        const key = 'email' in person ? person.email : person.uid
        // Courtesies: the access and the notification in the app are already there.
        void import('../services/mailService')
          .then(async (mail) => {
            await mail.sendPushNotice('plans', planId, key, 'shared')
            if (EMAILS_ENABLED && !isAccount(key)) {
              await mail.sendInviteEmail('plans', planId, key, i18n.language)
            }
          })
          .catch(() => {})
      } catch {
        failed.push(person)
      }
    }
    return failed
  }
}
