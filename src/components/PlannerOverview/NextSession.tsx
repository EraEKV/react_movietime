import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { usePlanActions } from '../../hooks/usePlanner'
import { useTitleBackdrop } from '../../hooks/useTitleBackdrop'
import { imageUrl } from '../../shared/api/tmdb'
import { useMinute } from '../../shared/hooks/useMinute'
import { formatRuntime } from '../../shared/lib/format'
import AvatarStack from '../../shared/ui/AvatarStack/AvatarStack'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import ProgressBar from '../../shared/ui/ProgressBar/ProgressBar'
import type { Plan, PlannedSession, PlanSession } from '../../types/plan'
import { formatDay, relativeDay } from '../../utils/calendar'
import { listNames } from '../../utils/friends'
import {
  canEditSessions,
  companyOf,
  planErrorMessage,
  planProgress,
  scheduleDays,
  stubOf,
  untilSession,
} from '../../utils/planner'
import { parseMediaKey } from '../../utils/media'
import { roleOf } from '../../utils/sharing'
import Cover from '../Cover/Cover'
import RescheduleDialog from '../Planner/RescheduleDialog'
import { watchLink } from '../Tonight/watchLink'
import styles from './PlannerOverview.module.css'

const PLANS_SHOWN = 3

interface NextSessionProps {
  /** The nearest evening; null when nothing is ahead. */
  item: PlannedSession | null
  /** Sessions of that plan known to the page, for the dialog that moves them. */
  known: PlanSession[]
  plans: Plan[]
  /** Plan id → a poster, for marathons, which have none of their own. */
  posters: Record<string, string | null>
  today: string
  onMessage: (text: string, error?: boolean) => void
}

/** The top of the plans page: the nearest evening with its picture, and the running plans. */
export default function NextSession({
  item,
  known,
  plans,
  posters,
  today,
  onMessage,
}: NextSessionProps) {
  const { t } = useTranslation(['planner', 'home'])
  const title = item ? titleOf(item) : null
  const backdrop = useTitleBackdrop(title)
  return (
    <Cover backdropPath={backdrop} shade="bottom" className={styles.cover}>
      {item ? (
        <Evening
          key={item.session.id}
          item={item}
          known={known}
          today={today}
          onMessage={onMessage}
        />
      ) : (
        <div className={styles.evening2}>
          <h1>{t('title')}</h1>
          <p className={styles.company}>{t('week.nothingAhead')}</p>
          <div className={styles.buttons}>
            <ButtonLink to="/planner/new" variant="primary" size="lg" icon="plus">
              {t('newPlan')}
            </ButtonLink>
          </div>
        </div>
      )}
      <RunningPlans plans={plans} posters={posters} />
    </Cover>
  )
}

/** What is watched that evening: the series, or the film of a marathon. */
function titleOf({ plan, session }: PlannedSession) {
  if (plan.media) return plan.media
  const key = parseMediaKey(session.units[0]?.mediaKey ?? '')
  return key && { mediaType: key.mediaType, tmdbId: key.id }
}

function Evening({
  item,
  known,
  today,
  onMessage,
}: Omit<NextSessionProps, 'item' | 'plans' | 'posters'> & {
  item: PlannedSession
}) {
  const { plan, session } = item
  const { t } = useTranslation(['planner', 'home'])
  const { user } = useAuth()
  const now = useMinute()
  const actions = usePlanActions()
  const [moving, setMoving] = useState(false)
  const [busy, setBusy] = useState(false)
  const role = roleOf(plan, user)
  const editable = role !== null && canEditSessions(role)
  const people = companyOf(plan, user)
  const title = titleOf(item)
  const minutes = untilSession(session, now)
  const stub = stubOf(session)
  const name = plan.media?.title ?? session.units[0]?.title ?? plan.title

  async function mark() {
    setBusy(true)
    try {
      await actions.complete(plan, session)
      onMessage(t('week.marked', { title: name }))
    } catch (error) {
      onMessage(planErrorMessage(error), true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.evening2}>
      <span className={styles.countdown}>
        {minutes <= 0
          ? t('week.now')
          : minutes < 24 * 60
            ? t('week.in', { time: formatRuntime(minutes) })
            : relativeDay(session.date, today)}
      </span>
      <p className={styles.when}>
        {[relativeDay(session.date, today), session.time].join(', ')}
        {stub.isEpisode && ` · ${stub.number}`}
      </p>
      <h1>
        <Link to={`/planner/${plan.id}`}>{name}</Link>
      </h1>
      <p className={styles.company}>
        <AvatarStack people={people} size={34} />
        {people.length > 0 ? listNames(people, 3) : t('home:tonight.tickets.alone')}
      </p>
      <div className={styles.buttons}>
        {title && (
          <ButtonLink
            {...watchLink({ mediaType: title.mediaType, id: title.tmdbId })}
            variant="primary"
            size="lg"
            icon="play"
          >
            {t('home:tonight.watch')}
          </ButtonLink>
        )}
        {editable && (
          <Button size="lg" onClick={() => setMoving(true)}>
            {t('week.move')}
          </Button>
        )}
        {role === 'owner' && (
          <ButtonLink
            to={`/planner/${plan.id}`}
            state={{ share: 'open' }}
            className={styles.inviteAction}
            size="lg"
            icon="users"
          >
            {t('week.invite')}
          </ButtonLink>
        )}
        {editable && (
          <Button size="lg" icon="check" loading={busy} onClick={() => void mark()}>
            {t('side.mark')}
          </Button>
        )}
      </div>
      {moving && (
        <RescheduleDialog
          session={session}
          sessions={known}
          today={today}
          onClose={() => setMoving(false)}
          onMove={async (date, shiftLater, time) => {
            try {
              await actions.reschedule(plan, session, date, shiftLater, time)
              onMessage(
                t('moved', {
                  title: name,
                  date: formatDay(date, { weekday: 'short', month: 'short', day: 'numeric' }),
                }),
              )
            } catch (error) {
              throw new Error(planErrorMessage(error), { cause: error })
            }
          }}
        />
      )}
    </div>
  )
}

export function RunningPlans({ plans, posters }: Pick<NextSessionProps, 'plans' | 'posters'>) {
  const { t } = useTranslation(['planner', 'common'])
  const [all, setAll] = useState(false)
  const active = plans.filter((plan) => plan.status === 'active')
  if (active.length === 0) return null
  const shown = all ? active : active.slice(0, PLANS_SHOWN)
  return (
    <section className={styles.running} aria-label={t('week.running')}>
      <h2>{t('week.running')}</h2>
      <ul>
        {shown.map((plan) => {
          const poster = imageUrl(plan.media?.posterPath ?? posters[plan.id], 'w154')
          return (
            <li key={plan.id}>
              <Link to={`/planner/${plan.id}`} className={styles.plan}>
                <span className={styles.planPoster}>{poster && <img src={poster} alt="" />}</span>
                <span className={styles.planText}>
                  <b>{plan.title}</b>
                  <span>{scheduleDays(plan.options)}</span>
                  <ProgressBar
                    value={planProgress(plan)}
                    label={t('side.progress', { title: plan.title })}
                  />
                </span>
                <b>{t('week.done', { done: plan.doneUnits, total: plan.totalUnits })}</b>
              </Link>
            </li>
          )
        })}
      </ul>
      {active.length > PLANS_SHOWN && (
        <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>
          {all ? t('common:actions.showLess') : t('week.allPlans', { count: active.length })}
        </Button>
      )}
    </section>
  )
}
