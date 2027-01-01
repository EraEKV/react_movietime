import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { imageUrl } from '../../shared/api/tmdb'
import { useAuth } from '../../hooks/useAuth'
import { usePlanActions, useUpcoming } from '../../hooks/usePlanner'
import type { PlannedSession } from '../../types/plan'
import { formatDay, relativeDay } from '../../utils/calendar'
import { formatRuntime } from '../../shared/lib/format'
import {
  canEditSessions,
  planErrorMessage,
  planProgress,
  sessionPoster,
  unitWord,
} from '../../utils/planner'
import { unitsLabel } from '../../utils/schedule'
import { roleOf } from '../../utils/sharing'
import Badge from '../../shared/ui/Badge/Badge'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Card from '../../shared/ui/Card/Card'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import ProgressBar from '../../shared/ui/ProgressBar/ProgressBar'
import { updateHomeShape } from '../../storage/homeShapeStorage'
import UpNextSkeleton from './UpNextSkeleton'
import styles from './Home.module.css'

const SHOWN = 2

/** Lazy part of "Up next": the planner hooks load only for signed-in users on Home. */
export default function UpNextList() {
  const { t } = useTranslation('home')
  const upcoming = useUpcoming()
  const [error, setError] = useState<string | null>(null)

  if (upcoming.plans.status === 'error' || upcoming.status === 'error') {
    return (
      <Card>
        <ErrorState
          title={t('upNext.error')}
          body={t('upNext.errorBody')}
          onRetry={() => {
            upcoming.plans.retry()
            upcoming.retry()
          }}
          headingLevel="h3"
        />
      </Card>
    )
  }
  if (!upcoming.sessions) return <UpNextSkeleton />

  // Still to watch first; a session marked tonight stays visible with its "Watched" state.
  const next = upcoming.sessions
    .filter(
      (s) =>
        s.session.status === 'pending' ||
        (s.session.status === 'done' && s.session.date === upcoming.today),
    )
    .slice(0, SHOWN)

  if (next.length === 0) {
    return (
      <Measured cards={0}>
        <Card>
          <EmptyState
            icon="calendar"
            headingLevel="h3"
            title={t('upNext.emptyTitle')}
            body={t('upNext.emptyBody')}
            actions={
              <ButtonLink to="/planner/new" variant="primary" icon="plus">
                {t('upNext.create')}
              </ButtonLink>
            }
          />
        </Card>
      </Measured>
    )
  }

  return (
    <>
      <Measured cards={next.length}>
        <div className={styles.upNext}>
          {next.map((item, i) => (
            <UpNextCard
              key={item.session.id}
              item={item}
              today={upcoming.today}
              primary={i === 0}
              onError={setError}
            />
          ))}
        </div>
      </Measured>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </>
  )
}

/** Remembers how much room the block takes, for the placeholder of the next visit. */
function Measured({ cards, children }: { cards: number; children: ReactNode }) {
  const block = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = block.current
    if (!element) return
    // Observed, not read once: fonts and a rotated phone change the height later.
    const observer = new ResizeObserver(() => {
      const height = Math.round(element.getBoundingClientRect().height)
      if (height > 0) updateHomeShape({ upNext: { cards, height, width: window.innerWidth } })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [cards])

  return <div ref={block}>{children}</div>
}

function UpNextCard({
  item: { plan, session },
  today,
  primary,
  onError,
}: {
  item: PlannedSession
  today: string
  primary: boolean
  onError: (message: string | null) => void
}) {
  const { t } = useTranslation('home')
  const { user } = useAuth()
  const actions = usePlanActions()
  const [busy, setBusy] = useState(false)
  const role = roleOf(plan, user)
  const poster = imageUrl(sessionPoster(plan, session.units), 'w154')
  const day = relativeDay(session.date, today)
  const when = `${session.date === today ? t('upNext.tonight') : day} · ${session.time}`
  const finish = plan.endDate ? formatDay(plan.endDate, { month: 'short', day: 'numeric' }) : '—'

  async function mark() {
    setBusy(true)
    onError(null)
    try {
      await actions.complete(plan, session)
    } catch (error) {
      onError(planErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className={styles.upNextCard}>
      <Link
        to={`/planner/${plan.id}`}
        className={styles.upNextPoster}
        tabIndex={-1}
        aria-hidden="true"
      >
        {poster && <img src={poster} alt="" />}
      </Link>
      <div className={styles.upNextBody}>
        <div className={styles.upNextMeta}>
          <Badge icon="clock">{when}</Badge>
          <span className={styles.muted}>
            {[unitsLabel(session.units), formatRuntime(session.minutes)]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        <h3 className={styles.upNextTitle}>
          <Link to={`/planner/${plan.id}`}>{plan.media?.title ?? plan.title}</Link>
        </h3>
        <ProgressBar
          value={planProgress(plan)}
          label={t('upNext.progress', { title: plan.title })}
          caption={t('upNext.caption', {
            done: plan.doneUnits,
            total: unitWord(plan, plan.totalUnits),
            finish,
          })}
        />
      </div>
      {session.status === 'done' ? (
        <Badge icon="check" tone="success">
          {t('upNext.watched')}
        </Badge>
      ) : (
        role &&
        canEditSessions(role) && (
          <Button
            variant={primary ? 'primary' : 'secondary'}
            icon="check"
            loading={busy}
            onClick={() => void mark()}
            className={styles.upNextAction}
          >
            {t('upNext.mark')}
          </Button>
        )
      )}
    </article>
  )
}
