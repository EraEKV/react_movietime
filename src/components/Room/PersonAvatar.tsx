import type { RoomCard } from '../../../api/_lib/room'
import Avatar from '../../shared/ui/Avatar/Avatar'
import { parseAvatar } from '../../utils/avatar'

/** A picture from a card that came through the room. */
export default function PersonAvatar({
  person,
  size = 32,
}: {
  person: RoomCard | undefined
  size?: number
}) {
  return (
    <Avatar
      name={person?.name ?? ''}
      photoUrl={person?.photoURL}
      avatar={parseAvatar(person?.avatar)}
      size={size}
    />
  )
}
