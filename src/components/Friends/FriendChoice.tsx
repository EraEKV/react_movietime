import { useTranslation } from 'react-i18next'
import { useFriends } from '../../hooks/useFriends'
import Avatar from '../../shared/ui/Avatar/Avatar'
import Icon from '../../shared/ui/Icon/Icon'
import styles from './FriendChoice.module.css'

interface FriendChoiceProps {
  /** Members already: emails and uids. They are not offered. */
  taken: string[]
  /** Chosen just now, shown as pressed; for a form that invites later. */
  chosen?: string[]
  onPick: (friend: { uid: string; name: string }) => void
}

/** My friends as buttons with faces: one press invites, no address needed. */
export default function FriendChoice({ taken, chosen, onPick }: FriendChoiceProps) {
  const { t } = useTranslation()
  const { friends } = useFriends()
  const offered = (friends ?? []).filter((friend) => friend.card && !taken.includes(friend.uid))
  if (offered.length === 0) return null
  return (
    <ul className={styles.friends} aria-label={t('nav.friends')}>
      {offered.map((friend) => {
        const name = friend.card?.name ?? ''
        const on = chosen?.includes(friend.uid)
        return (
          <li key={friend.uid}>
            <button
              type="button"
              className={styles.friend}
              aria-pressed={chosen && on}
              onClick={() => onPick({ uid: friend.uid, name })}
            >
              <Avatar
                name={name}
                photoUrl={friend.card?.photoURL}
                avatar={friend.card?.avatar}
                size={34}
              />
              {name}
              {!chosen && <Icon name="plus" size={16} />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
