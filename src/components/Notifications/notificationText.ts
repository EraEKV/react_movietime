import type { TFunction } from 'i18next'
import type { IconName } from '../../shared/ui/Icon/icons'
import type { AppNotification } from '../../types/notifications'
import { sharePath } from '../../utils/sharing'

/** What it is about, as a page of the app. */
export function pathOf(item: AppNotification): string {
  if (item.type === 'friend') return '/friends'
  if (item.type === 'room') return `/room/${item.roomId}`
  return sharePath(item.collection, item.targetId)
}

/** What happened, in one sentence. */
export function notificationText(n: AppNotification, t: TFunction<'notifications'>): string {
  const name = n.fromName || '—'
  if (n.type === 'friend') return t(`friend.${n.event}`, { name })
  const values = { name, title: n.targetTitle }
  if (n.type === 'room') return t('room', values)
  if (n.type === 'shared') return t(`shared.${n.collection}.${n.role}`, values)
  if (n.type === 'proposal') return t('suggestion.proposal', { ...values, film: n.film })
  return t(n.decision === 'accepted' ? 'suggestion.accepted' : 'suggestion.rejected', {
    ...values,
    film: n.film,
  })
}

/** The mark on the face: what kind of news it is. */
export function kindIcon(n: AppNotification): IconName {
  if (n.type === 'room') return 'ticket'
  if (n.type === 'friend') return 'users'
  if (n.type === 'shared') return n.collection === 'plans' ? 'calendar' : 'shelf'
  return 'film'
}
