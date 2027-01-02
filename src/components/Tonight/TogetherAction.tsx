import type { ComponentProps, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriends } from '../../hooks/useFriends'
import { listNames } from '../../utils/friends'
import ActionButton from '../../shared/ui/ActionButton/ActionButton'
import Avatar from '../../shared/ui/Avatar/Avatar'
import styles from './Tonight.module.css'

const FACES = 2

interface TogetherActionProps {
  /** What opens the player: a link from another page or a click on the title's own one. */
  action: Pick<
    ComponentProps<typeof ActionButton>,
    'to' | 'state' | 'onClick' | 'disabled' | 'busy'
  >
  /** Shown instead while no friend is online. */
  alone: ReactNode
  /** Shown after it, e.g. watching without them. */
  beside?: ReactNode
}

/**
 * "Watch together" while friends are online. A chunk of its own: it brings the friends and
 * Firestore along. The room is opened beside the player.
 */
export default function TogetherAction({ action, alone, beside }: TogetherActionProps) {
  const { t } = useTranslation('home')
  const { friends } = useFriends()
  const online = (friends ?? []).filter((friend) => friend.presence?.active && friend.card?.name)
  if (online.length === 0) return alone
  const names = online.map((friend) => friend.card?.name ?? '')
  return (
    <>
      <ActionButton
        tone="main"
        title={t('tonight.together')}
        note={t('tonight.online', { names: listNames(names, FACES) })}
        {...action}
        leading={
          <span className={styles.faces} aria-hidden="true">
            {online.slice(0, FACES).map((friend) => (
              <Avatar
                key={friend.uid}
                name={friend.card?.name ?? ''}
                photoUrl={friend.card?.photoURL}
                avatar={friend.card?.avatar}
                size={32}
              />
            ))}
          </span>
        }
      />
      {beside}
    </>
  )
}
