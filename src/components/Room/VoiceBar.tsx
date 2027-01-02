import { useTranslation } from 'react-i18next'
import type { useRoomCall } from '../../hooks/useRoomCall'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import IconButton from '../../shared/ui/IconButton/IconButton'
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

/** The voice call: nobody has to be in it, the room works without. */
export default function VoiceBar({ call, count }: { call: Call; count: number }) {
  const { t } = useTranslation('room')
  const { state } = call
  const problem = state === 'denied' || state === 'no-mic' || state === 'failed'
  return (
    <section className={styles.voice} aria-label={t('call.title')}>
      <Icon name="headphones" size={20} className={styles.voiceIcon} />
      <div className={styles.who}>
        <strong>{state === 'on' ? t('call.on', { count }) : t('call.title')}</strong>
        <span className={styles.note} role={problem ? 'alert' : undefined}>
          {state === 'on'
            ? t(call.muted ? 'call.mutedYou' : 'call.onNote')
            : t(
                problem
                  ? `call.${state}`
                  : state === 'connecting'
                    ? 'call.connecting'
                    : 'call.note',
              )}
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
        <Button size="sm" loading={state === 'connecting'} onClick={call.join}>
          {t(problem ? 'gate.again' : 'call.join')}
        </Button>
      )}
    </section>
  )
}
