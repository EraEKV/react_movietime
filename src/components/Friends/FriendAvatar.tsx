import type { PersonCard } from '../../types/friends'
import Avatar from '../../shared/ui/Avatar/Avatar'
import styles from './Friends.module.css'

interface FriendAvatarProps {
  card: PersonCard | null
  /** Shown while the card is loading, or when the person has none. */
  fallbackName: string
  online?: boolean
  size?: number
}

/** A person's picture with a green dot while they're online. The dot only repeats the text. */
export default function FriendAvatar({
  card,
  fallbackName,
  online = false,
  size = 44,
}: FriendAvatarProps) {
  return (
    <span className={styles.avatar}>
      <Avatar
        name={card?.name || fallbackName}
        photoUrl={card?.photoURL}
        avatar={card?.avatar}
        size={size}
      />
      {online && (
        <span
          className={styles.dot}
          style={{ width: Math.round(size * 0.22), height: Math.round(size * 0.22) }}
          aria-hidden="true"
        />
      )}
    </span>
  )
}
