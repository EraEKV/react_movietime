import { useTranslation } from 'react-i18next'
import { useFriends } from '../../hooks/useFriends'
import { listNames } from '../../utils/friends'
import ActionButton from '../../shared/ui/ActionButton/ActionButton'
import Avatar from '../../shared/ui/Avatar/Avatar'
import type { WatchLink } from './watchLink'
import styles from './Tonight.module.css'

const FACES = 2

/**
 * "Watch together" while friends are online, otherwise plain "Watch". A chunk of its own: it
 * brings the friends and Firestore along. The room is opened beside the player.
 */
export default function TogetherAction({ link, disabled }: { link: WatchLink; disabled: boolean }) {
  const { t } = useTranslation('home')
  const { friends } = useFriends()
  const online = (friends ?? []).filter((friend) => friend.presence?.active && friend.card?.name)
  if (online.length === 0) {
    return (
      <ActionButton
        tone="main"
        icon="play"
        title={t('tonight.watch')}
        note={t('tonight.watchNote')}
        disabled={disabled}
        {...link}
      />
    )
  }
  const names = online.map((friend) => friend.card?.name ?? '')
  return (
    <ActionButton
      tone="main"
      title={t('tonight.together')}
      note={t('tonight.online', { names: listNames(names, FACES) })}
      disabled={disabled}
      {...link}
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
  )
}
