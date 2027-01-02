import { useTranslation } from 'react-i18next'
import type { RoomView } from '../../../api/_lib/room'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import type { IconName } from '../../shared/ui/Icon/icons'
import type { RoomLine } from '../../utils/roomLine'
import { eventText } from './eventText'
import PersonAvatar from './PersonAvatar'
import styles from './Room.module.css'

interface StatusLineProps {
  line: RoomLine
  room: RoomView | null
  /** Messages that came while the player was in its own full screen. */
  missed: number
  /** Starts, or goes on, without waiting. */
  onSkip: () => void
  onSeek: (seconds: number) => void
  onOpenChat: () => void
}

/** Under the video, always as high: what is going on, and the one thing that can be done. */
export default function StatusLine({
  line,
  room,
  missed,
  onSkip,
  onSeek,
  onOpenChat,
}: StatusLineProps) {
  const { t } = useTranslation('room')
  const person = (uid: string) => room?.people.find((other) => other.uid === uid)
  const quiet = line.kind === 'watching' || line.kind === 'message' || line.kind === 'event'

  let icon: IconName = 'info'
  let text: string
  let time: string | undefined
  let who: string | null = null
  let action: { label: string; primary?: boolean; run: () => void } | null = null

  if (missed > 0 && quiet) {
    icon = 'chat'
    text = t('line.missed', { count: missed })
    action = { label: t('line.show'), run: onOpenChat }
  } else {
    switch (line.kind) {
      case 'alone':
        icon = 'check'
        text = t('line.alone')
        action = { label: t('line.start'), primary: true, run: onSkip }
        break
      case 'waiting':
      case 'hold':
        icon = 'clock'
        text = t(`line.${line.kind}`, { names: line.names.join(', ') })
        if (line.skip) action = { label: t('line.dontWait'), run: onSkip }
        break
      case 'refused':
        text = t('line.refused', { name: line.name })
        break
      case 'version':
        text = line.translation
          ? t('line.version', { name: line.translation })
          : t('line.versionPlain')
        break
      case 'message':
        who = line.entry.uid
        text = `${line.entry.name}: ${line.entry.text}`
        action = { label: t('line.openChat'), run: onOpenChat }
        break
      case 'event': {
        who = line.entry.uid || null
        ;({ text, time } = eventText(line.entry, t))
        const { back } = line
        if (back !== null) action = { label: t('line.back'), run: () => onSeek(back) }
        break
      }
      case 'lost':
        icon = 'wifi-off'
        text = t('line.lost')
        break
      default:
        icon = (
          {
            watching: 'play',
            ended: 'check',
            tap: 'play',
            paused: 'clock',
            loading: 'clock',
            holdYou: 'clock',
            connecting: 'clock',
          } as const
        )[line.kind]
        text = t(`line.${line.kind}`)
    }
  }

  return (
    <div className={styles.line}>
      {who && person(who) ? (
        <PersonAvatar person={person(who)} size={24} />
      ) : (
        <span className={styles.lineIcon} aria-hidden="true">
          <Icon name={icon} size={16} />
        </span>
      )}
      <p className={styles.lineText} role="status">
        {text}
        {time && <span className={styles.time}> · {time}</span>}
      </p>
      {action ? (
        <Button size="sm" variant={action.primary ? 'primary' : 'secondary'} onClick={action.run}>
          {action.label}
        </Button>
      ) : (
        room && (
          <span className={styles.lineAside}>
            {t('line.people', { count: room.people.length })}
          </span>
        )
      )}
    </div>
  )
}
