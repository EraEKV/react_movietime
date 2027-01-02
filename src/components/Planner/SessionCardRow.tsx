import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { cx } from '../../shared/lib/cx'
import { formatRuntime } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import IconButton from '../../shared/ui/IconButton/IconButton'
import type { PlanSession } from '../../types/plan'
import { formatDay } from '../../utils/calendar'
import { stubOf } from '../../utils/planner'
import { unitsLabel } from '../../utils/schedule'
import styles from './SessionCardRow.module.css'

interface SessionCardRowProps {
  session: PlanSession
  today: string
  /** The evening that comes next: it stands out and has the main button. */
  isNext: boolean
  editable: boolean
  canUndo: boolean
  busy: 'complete' | 'skip' | 'undo' | null
  onComplete: () => void
  onSkip: () => void
  onUndo: () => void
  onReschedule: () => void
  children?: ReactNode
}

/** An evening of a plan in the new design: the date as a small ticket, the title, one action. */
export default function SessionCardRow(props: SessionCardRowProps) {
  const { session, today, isNext, editable, busy } = props
  const { t } = useTranslation(['planner', 'common'])
  const { user } = useAuth()
  const unit = session.units[0]
  const stub = stubOf(session)
  const pending = session.status === 'pending'
  const several = session.units.length > 1
  // The name of an episode can give the story away, so it waits until the evening comes.
  const hidden = stub.isEpisode && pending && !isNext
  const title = several
    ? t('common:count.episodes', { count: session.units.length })
    : hidden
      ? t('row.hidden')
      : (unit?.title ?? '')
  const by = session.doneBy && (session.doneBy.uid === user?.uid ? t('you') : session.doneBy.name)
  const units = unitsLabel(session.units)
  return (
    <li
      id={`session-${session.id}`}
      className={cx(styles.row, isNext && styles.next, !pending && styles.past)}
    >
      <div className={styles.date}>
        <b>{Number(session.date.slice(-2))}</b>
        <span>{formatDay(session.date, { month: 'short', weekday: 'short' })}</span>
      </div>
      <div className={styles.text}>
        <b>{title}</b>
        <span>
          {[
            session.time,
            stub.isEpisode && (several ? units : stub.number),
            formatRuntime(session.minutes),
          ]
            .filter(Boolean)
            .join(', ')}
          {pending && session.date < today && ` · ${t('row.missed').toLowerCase()}`}
        </span>
        {props.children}
      </div>
      <div className={styles.actions}>
        {!pending && (
          <span className={cx(styles.status, session.status === 'done' && styles.done)}>
            <Icon name={session.status === 'done' ? 'check' : 'skip'} size={18} />
            <span>
              {t(session.status === 'done' ? 'row.watched' : 'row.skipped')}
              {by && `, ${by}`}
            </span>
          </span>
        )}
        {editable && pending && (
          <>
            {isNext && (
              <Button
                variant="primary"
                icon="check"
                loading={busy === 'complete'}
                disabled={busy !== null}
                onClick={props.onComplete}
              >
                {t('row.mark')}
              </Button>
            )}
            <IconButton
              icon="calendar"
              label={t('row.reschedule', { units })}
              disabled={busy !== null}
              onClick={props.onReschedule}
            />
            {!isNext && (
              <IconButton
                icon="check"
                label={`${t('row.mark')}: ${units}`}
                disabled={busy !== null}
                onClick={props.onComplete}
              />
            )}
            <IconButton
              icon="skip"
              label={t('row.skip', { units })}
              disabled={busy !== null}
              onClick={props.onSkip}
            />
          </>
        )}
        {editable && !pending && props.canUndo && (
          <IconButton
            icon="undo"
            label={t(session.status === 'done' ? 'row.undoWatched' : 'row.undoSkip', { units })}
            disabled={busy !== null}
            onClick={props.onUndo}
          />
        )}
      </div>
    </li>
  )
}
