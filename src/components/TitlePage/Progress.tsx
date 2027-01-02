import { useTranslation } from 'react-i18next'
import { formatRuntime } from '../../shared/lib/format'
import Icon from '../../shared/ui/Icon/Icon'
import styles from './TitlePage.module.css'

interface ProgressProps {
  /** "Season 2, episode 4", or what is left of a film. */
  title: string
  /** Minutes; 0 when it wasn't begun. */
  minute: number
  runtime: number | null
  /** Episodes; null for a film. */
  done: number | null
  total: number | null
  onWatch: () => void
}

/** Where the person stopped, as one button that goes on from there. */
export default function Progress(props: ProgressProps) {
  const { title, minute, runtime, done, total, onWatch } = props
  const { t } = useTranslation('catalog')
  const left = runtime && minute > 0 ? formatRuntime(Math.max(1, runtime - minute)) : null
  const share =
    runtime && minute > 0
      ? Math.min(1, minute / runtime)
      : total && done !== null
        ? done / total
        : 0
  return (
    <button type="button" className={styles.progress} onClick={onWatch}>
      <span className={styles.progressText}>
        <b>{title}</b>
        {left && <span>{t('page.left', { time: left })}</span>}
      </span>
      <span className={styles.track} aria-hidden="true">
        <i style={{ width: `${share * 100}%` }} />
      </span>
      {done !== null && total ? (
        <span className={styles.progressNote}>{t('page.watchedOf', { done, count: total })}</span>
      ) : null}
      <span className={styles.progressPlay} aria-hidden="true">
        <Icon name="play" size={20} />
      </span>
    </button>
  )
}
