import { useTranslation } from 'react-i18next'
import { useFriendActions, useFriendRequests } from '../../hooks/useFriends'
import { cx } from '../../shared/lib/cx'
import { relativeTime } from '../../shared/lib/relativeTime'
import Avatar from '../../shared/ui/Avatar/Avatar'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Icon from '../../shared/ui/Icon/Icon'
import type { AppNotification, FriendNotification } from '../../types/notifications'
import { kindIcon, notificationText, pathOf } from './notificationText'
import styles from './NotificationCard.module.css'

interface NotificationCardProps {
  item: AppNotification
  onOpen: () => void
  /** Runs a change and says it when it fails. */
  run: (action: Promise<unknown>) => void
  onMarkRead: () => Promise<void>
  onDismiss: () => Promise<void>
}

/** Who, what and the answer right here. What has been read lies without a panel. */
export default function NotificationCard(props: NotificationCardProps) {
  const { item, onOpen, run, onMarkRead, onDismiss } = props
  const { t } = useTranslation('notifications')
  const text = notificationText(item, t)
  const name = item.fromName
  // The name stands out; the sentence is the translators' and may put it anywhere.
  const at = name ? text.indexOf(name) : -1
  const room = item.type === 'room'
  return (
    <li className={cx(styles.card, !item.read && styles.new)}>
      <span className={styles.face}>
        <Avatar name={name || '?'} size={44} />
        <span className={styles.kind}>
          <Icon name={kindIcon(item)} size={14} />
        </span>
      </span>
      <div className={styles.body}>
        <p>
          {at < 0 ? (
            text
          ) : (
            <>
              {text.slice(0, at)}
              <b>{name}</b>
              {text.slice(at + name.length)}
            </>
          )}
          {!item.read && <span className="sr-only">. {t('unreadMark')}</span>}
        </p>
        <div className={styles.actions}>
          {item.type === 'friend' && item.event === 'request' ? (
            <FriendAnswer item={item} onOpen={onOpen} run={run} onDone={onMarkRead} />
          ) : (
            <ButtonLink
              to={pathOf(item)}
              variant={room && !item.read ? 'primary' : 'secondary'}
              size="sm"
              onClick={onOpen}
            >
              {t(room ? 'page.enter' : 'open')}
            </ButtonLink>
          )}
          <Button
            size="sm"
            variant="ghost"
            title={
              item.type === 'shared' ? t('declineHint', { title: item.targetTitle }) : undefined
            }
            onClick={() => run(onDismiss())}
          >
            {t(item.type === 'shared' ? 'decline' : room ? 'page.no' : 'dismiss')}
          </Button>
        </div>
      </div>
      <time dateTime={item.createdAt}>{relativeTime(item.createdAt)}</time>
    </li>
  )
}

/** A request is accepted right here while it still waits; otherwise it only leads to people. */
function FriendAnswer({
  item,
  onOpen,
  run,
  onDone,
}: {
  item: FriendNotification
  onOpen: () => void
  run: (action: Promise<unknown>) => void
  onDone: () => Promise<void>
}) {
  const { t } = useTranslation('notifications')
  const { incoming, loading } = useFriendRequests()
  const actions = useFriendActions()
  const request = incoming.find((one) => one.fromUid === item.fromUid)
  if (!request && !loading) {
    return (
      <ButtonLink to="/friends" size="sm" onClick={onOpen}>
        {t('open')}
      </ButtonLink>
    )
  }
  return (
    <Button
      size="sm"
      disabled={!request}
      onClick={() => request && run(actions.accept(request).then(onDone))}
    >
      {t('page.accept')}
    </Button>
  )
}
