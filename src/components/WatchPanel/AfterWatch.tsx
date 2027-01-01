import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import ScorePicker from '../ScorePicker/ScorePicker'
import styles from './AfterWatch.module.css'

interface AfterWatchProps {
  title: string
  /** Title of the episode, or what the button will do. */
  note?: string
  /** It has been marked, not only offered. */
  done: boolean
  /** Left out when ratings of episodes are turned off. */
  score?: { value: number | null; onChange: (value: number | null) => void }
  next?: { label: string; onClick: () => void }
  onUndo?: () => void
  onClose: () => void
}

/**
 * The one window after watching: on a phone at the bottom of the screen, otherwise right under
 * the video. It never covers the video and never takes the focus from it.
 */
export default function AfterWatch({
  title,
  note,
  done,
  score,
  next,
  onUndo,
  onClose,
}: AfterWatchProps) {
  const { t } = useTranslation(['catalog', 'common'])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    void box.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })
  }, [])

  return (
    <div ref={box} className={styles.window} role="dialog" aria-label={t('pick.afterLabel')}>
      <div className={styles.head} role="status">
        {done && (
          <span className={styles.check}>
            <Icon name="check" size={18} />
          </span>
        )}
        <div>
          <p className={styles.title}>{title}</p>
          {note && <p className={styles.note}>{note}</p>}
        </div>
      </div>
      {score && <ScorePicker value={score.value} onChange={score.onChange} />}
      <div className={styles.actions}>
        {next && (
          <Button variant="primary" icon="play" onClick={next.onClick}>
            {next.label}
          </Button>
        )}
        <Button onClick={onClose}>{t(done ? 'pick.done' : 'common:actions.close')}</Button>
        {onUndo && (
          <Button variant="ghost" icon="undo" onClick={onUndo}>
            {t('common:actions.undo')}
          </Button>
        )}
      </div>
    </div>
  )
}
