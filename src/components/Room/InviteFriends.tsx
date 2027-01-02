import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriends, useNow } from '../../hooks/useFriends'
import { inviteToRoom, RoomError } from '../../services/roomService'
import { useTimedState } from '../../shared/hooks/useTimedState'
import Button from '../../shared/ui/Button/Button'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import TextField from '../../shared/ui/TextField/TextField'
import { byPresence, isOnline, presenceLabel } from '../../utils/friends'
import FriendAvatar from '../Friends/FriendAvatar'
import styles from './Invite.module.css'

interface InviteFriendsProps {
  roomId: string
  /** Already in the room: they need no invitation. */
  inside: string[]
}

type Sent = Record<string, 'sending' | 'sent' | 'failed'>

/** The link to the room, and friends to send it to: those who are online come first. */
export default function InviteFriends({ roomId, inside }: InviteFriendsProps) {
  const { t } = useTranslation(['room', 'friends'])
  const { friends } = useFriends()
  const now = useNow()
  const [sent, setSent] = useState<Sent>({})
  const [copied, showCopied] = useTimedState<'copied' | 'manual'>(2500)
  const field = useRef<HTMLInputElement>(null)
  const url = `${window.location.origin}/room/${roomId}`
  const list = friends?.filter((friend) => !inside.includes(friend.uid)).toSorted(byPresence)

  async function send(uid: string) {
    setSent((before) => ({ ...before, [uid]: 'sending' }))
    let result: Sent[string] = 'sent'
    try {
      await inviteToRoom(roomId, uid)
    } catch (error) {
      // Somebody else has just invited the same friend: it is there.
      if (!(error instanceof RoomError && error.code === 'too-many')) result = 'failed'
    }
    setSent((before) => ({ ...before, [uid]: result }))
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      showCopied('copied')
    } catch {
      field.current?.select()
      showCopied('manual')
    }
  }

  return (
    <div className={styles.invite}>
      <div className={styles.link}>
        <TextField
          ref={field}
          label={t('room:invite.link')}
          icon="link"
          value={url}
          onChange={() => {}}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
          hint={t(copied === 'manual' ? 'room:invite.manual' : 'room:invite.linkNote')}
        />
        <Button
          icon={copied === 'copied' ? 'check' : 'copy'}
          className={styles.copy}
          onClick={() => void copy()}
        >
          {t(copied === 'copied' ? 'room:invite.copied' : 'room:invite.copy')}
        </Button>
      </div>
      <h3 className={styles.heading}>{t('room:invite.friends')}</h3>
      {!list ? (
        <Skeleton height={56} radius="md" />
      ) : list.length === 0 ? (
        <p className={styles.note}>{t('room:invite.noFriends')}</p>
      ) : (
        <ul className={styles.friends}>
          {list.map((friend) => {
            const name = friend.card?.name || t('friends:someone')
            const state = sent[friend.uid]
            return (
              <li key={friend.uid} className={styles.friend}>
                <FriendAvatar
                  card={friend.card}
                  fallbackName={name}
                  online={isOnline(friend.presence)}
                  size={36}
                />
                <span className={styles.who}>
                  <strong className={styles.name}>{name}</strong>
                  <span className={styles.note} role={state ? 'status' : undefined}>
                    {state === 'sent' || state === 'failed'
                      ? t(`room:invite.${state}`)
                      : presenceLabel(friend.presence, now)}
                  </span>
                </span>
                <Button
                  size="sm"
                  icon={state === 'sent' ? 'check' : undefined}
                  disabled={state === 'sent'}
                  loading={state === 'sending'}
                  aria-label={`${t('room:invite.send')}: ${name}`}
                  onClick={() => void send(friend.uid)}
                >
                  {t('room:invite.send')}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
