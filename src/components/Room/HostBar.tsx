import { useTranslation } from 'react-i18next'
import type { RoomView } from '../../../api/_lib/room'
import Button from '../../shared/ui/Button/Button'
import styles from './Room.module.css'

interface HostBarProps {
  room: RoomView
  me: string
  onPause: () => void
  onPlay: () => void
  onMute: (uid: string) => void
}

/** Under the video for whoever runs the room: what works for everybody at once. */
export default function HostBar({ room, me, onPause, onPlay, onMute }: HostBarProps) {
  const { t } = useTranslation('room')
  const { phase } = room.play
  const open = room.people.filter((person) => person.uid !== me && person.voice?.muted === false)
  const calling = room.people.some((person) => person.uid !== me && person.voice)
  const stopped = phase === 'paused'
  return (
    <div className={styles.host}>
      <p>
        <b>{t('host.title')}</b>
        {(phase === 'playing' || stopped) && (
          <span>{t(stopped ? 'host.stopped' : 'host.playing')}</span>
        )}
      </p>
      <Button
        variant="primary"
        disabled={phase !== 'playing' && !stopped}
        onClick={stopped ? onPlay : onPause}
      >
        {t(stopped ? 'host.go' : 'host.stop')}
      </Button>
      {calling && (
        // They turn their microphones on again themselves.
        <Button
          icon="mic-off"
          disabled={open.length === 0}
          onClick={() => open.forEach((person) => onMute(person.uid))}
        >
          {t(open.length === 0 ? 'host.muted' : 'host.mute')}
        </Button>
      )}
    </div>
  )
}
