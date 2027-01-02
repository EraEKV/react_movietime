import { useTranslation } from 'react-i18next'
import type { useRoomCall } from '../../hooks/useRoomCall'
import { cx } from '../../shared/lib/cx'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import IconButton from '../../shared/ui/IconButton/IconButton'
import Switch from '../../shared/ui/Switch/Switch'
import styles from './Room.module.css'

export type Call = ReturnType<typeof useRoomCall>

/** The microphone: always in sight while in the call, also in the folded panel. */
export function MicButton({ call }: { call: Call }) {
  const { t } = useTranslation('room')
  return (
    <IconButton
      icon={call.muted ? 'mic-off' : 'mic'}
      label={t(call.muted ? 'call.unmute' : 'call.mute')}
      pressed={!call.muted}
      onClick={call.toggleMuted}
    />
  )
}

interface VoiceBarProps {
  call: Call
  count: number
  /** The others who are in it now. */
  names: string[]
  /** Whoever runs the room has closed it for this person. */
  closed: boolean
}

/** The voice call: nobody has to be in it, the room works without. */
export default function VoiceBar({ call, count, names, closed }: VoiceBarProps) {
  const { t } = useTranslation('room')
  const { state } = call
  const problem = state === 'denied' || state === 'no-mic' || state === 'failed'
  const live = state !== 'on' && !closed && names.length > 0
  function note() {
    if (state === 'on') return t(call.muted ? 'call.mutedYou' : 'call.onNote')
    if (closed) return t('call.closed')
    if (problem) return t(`call.${state}`)
    if (state === 'connecting') return t('call.connecting')
    return live ? t('call.now', { names: names.join(', ') }) : t('call.note')
  }
  return (
    <section className={styles.voice} aria-label={t('call.title')}>
      <div className={styles.voiceRow}>
        {state === 'on' && <Icon name="headphones" size={20} className={styles.voiceIcon} />}
        <div className={styles.who}>
          <strong className={cx(live && styles.live)}>
            {state === 'on' ? t('call.on', { count }) : t('call.title')}
          </strong>
          <span className={styles.callNote} role={problem ? 'alert' : undefined}>
            {note()}
          </span>
        </div>
        {state === 'on' ? (
          <>
            <MicButton call={call} />
            <Button size="sm" onClick={call.leave}>
              {t('call.leave')}
            </Button>
          </>
        ) : (
          <Button
            variant="primary"
            icon="headphones"
            loading={state === 'connecting'}
            disabled={closed}
            onClick={call.join}
          >
            {t(problem ? 'gate.again' : 'call.join')}
          </Button>
        )}
      </div>
      {/* Also before the call, so that joining doesn't move the chat. */}
      <Switch
        className={styles.clean}
        label={t(call.clean && call.noisy ? 'call.noisy' : 'call.clean')}
        checked={call.clean && !call.noisy}
        onChange={call.setClean}
      />
    </section>
  )
}
