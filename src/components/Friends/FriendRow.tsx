import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cx } from '../../shared/lib/cx'
import Badge from '../../shared/ui/Badge/Badge'
import Icon from '../../shared/ui/Icon/Icon'
import type { Friend } from '../../types/friends'
import { isOnline, presenceLabel } from '../../utils/friends'
import FriendAvatar from './FriendAvatar'
import styles from './Friends.module.css'

/** One friend: the whole row opens their page. */
export default function FriendRow({ friend, now }: { friend: Friend; now: number }) {
  const { t } = useTranslation('friends')
  const online = isOnline(friend.presence, now)
  const name = friend.card?.name || t('someone')
  return (
    <Link to={`/friends/${friend.uid}`} className={cx(styles.row, styles.rowLink)}>
      <FriendAvatar card={friend.card} fallbackName={name} online={online} />
      <span className={styles.who}>
        <strong className={styles.name}>{name}</strong>
        <span className={cx(styles.status, online && styles.online)}>
          {presenceLabel(friend.presence, now) ?? t('notSeen')}
        </span>
      </span>
      {friend.closeness === 'close' && (
        <Badge icon="heart" tone="strong">
          {t('close.badge')}
        </Badge>
      )}
      {friend.closeness === 'invited' && <Badge icon="heart">{t('close.invitedBadge')}</Badge>}
      <Icon name="chevron-right" size={18} className={styles.chevron} />
    </Link>
  )
}
