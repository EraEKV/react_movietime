import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoomPerson } from '../../../api/_lib/room'
import Toast from '../../shared/ui/Toast/Toast'
import { rememberVoiceAnswer, wasVoiceAnswered } from '../../storage/roomStorage'

/** Long enough to read and decide; the button in the panel stays anyway. */
const SHOWN_MS = 20_000

interface VoiceInviteProps {
  roomId: string
  /** The others who are in the call now. */
  people: RoomPerson[]
  /** This person could join now, and would see the question. */
  free: boolean
  onJoin: () => void
}

/**
 * Who is talking already, and a way to them. An answer counts for this room for good. Without
 * one the question comes back only when somebody else joins the call.
 */
export default function VoiceInvite({ roomId, people, free, onJoin }: VoiceInviteProps) {
  const { t } = useTranslation('room')
  const [answered, setAnswered] = useState(() => wasVoiceAnswered(roomId))
  const [seen, setSeen] = useState<readonly string[]>([])
  const inside = people.map((person) => person.uid).join()
  const open = free && !answered && people.some((person) => !seen.includes(person.uid))

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setSeen(inside.split(',')), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [open, inside])

  if (!open) return null
  function answer() {
    rememberVoiceAnswer(roomId)
    setAnswered(true)
  }
  return (
    <Toast
      icon="headphones"
      strong
      actionLabel={t('call.join')}
      onAction={() => {
        answer()
        onJoin()
      }}
      dismissLabel={t('call.notNow')}
      onDismiss={answer}
    >
      {t('call.inside', { names: people.map((person) => person.name).join(', ') })}
    </Toast>
  )
}
