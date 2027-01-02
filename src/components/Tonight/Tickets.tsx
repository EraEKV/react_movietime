import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../hooks/useAuth'
import { useUpcoming } from '../../hooks/usePlanner'
import { imageUrl } from '../../shared/api/tmdb'
import Button from '../../shared/ui/Button/Button'
import { updateHomeShape } from '../../storage/homeShapeStorage'
import type { Plan, PlanSession } from '../../types/plan'
import type { AuthUser } from '../../types/auth'
import { relativeDay } from '../../utils/calendar'
import { listNames } from '../../utils/friends'
import { sessionPoster } from '../../utils/planner'
import { membersOf, memberName, normalizeEmail } from '../../utils/sharing'
import Ticket, { NewTicket, TicketSkeleton } from '../Ticket/Ticket'
import styles from './Tonight.module.css'

const SHOWN = 2
const DAYS_AHEAD = 30

/** "M·04": the fourth evening of a plan of films; "2×04": an episode. */
function stubNumber(session: PlanSession): string {
  const unit = session.units[0]
  const two = (value: number) => String(value).padStart(2, '0')
  return unit?.season != null && unit.episode != null
    ? `${unit.season}×${two(unit.episode)}`
    : `M·${two(session.index + 1)}`
}

/** Everybody else on the plan. Members are known by email only. */
function othersOn(plan: Plan, user: AuthUser | null): string[] {
  const own = user?.email ? normalizeEmail(user.email) : null
  const members = membersOf(plan)
    .filter((member) => member.email !== own)
    .map((member) => memberName(member.email))
  return plan.ownerUid === user?.uid ? members : [plan.ownerName, ...members]
}

/** The next sessions of all plans. A chunk of its own: the planner brings Firestore along. */
export default function Tickets({ expected }: { expected: number }) {
  const { t } = useTranslation(['home', 'common'])
  const { user } = useAuth()
  const upcoming = useUpcoming(DAYS_AHEAD)
  const next = upcoming.sessions
    ?.filter(({ session }) => session.status === 'pending')
    .slice(0, SHOWN)
  const count = next?.length
  useEffect(() => {
    if (count !== undefined) updateHomeShape({ tickets: count })
  }, [count])

  if (upcoming.plans.status === 'error' || upcoming.status === 'error') {
    return (
      <p className={styles.failed} role="alert">
        {t('tonight.tickets.error')}
        <Button
          size="sm"
          icon="refresh"
          onClick={() => {
            upcoming.plans.retry()
            upcoming.retry()
          }}
        >
          {t('common:actions.tryAgain')}
        </Button>
      </p>
    )
  }
  if (!next) return <TicketsSkeleton count={expected} />
  return (
    <div className={styles.tickets}>
      {next.map(({ plan, session }) => {
        const people = othersOn(plan, user)
        const isEpisode = session.units[0]?.season != null
        return (
          <Ticket
            key={session.id}
            to={`/planner/${plan.id}`}
            // A plan of several films says which one it is tonight.
            title={plan.media?.title ?? session.units[0]?.title ?? plan.title}
            posterUrl={imageUrl(sessionPoster(plan, session.units), 'w342')}
            day={relativeDay(session.date, upcoming.today)}
            time={session.time}
            kind={t(isEpisode ? 'tonight.tickets.episode' : 'tonight.tickets.film')}
            number={stubNumber(session)}
            people={people}
            company={people.length > 0 ? listNames(people, 2) : t('tonight.tickets.alone')}
          />
        )
      })}
      <NewTicket to="/planner/new" />
    </div>
  )
}

export function TicketsSkeleton({ count }: { count: number }) {
  const { t } = useTranslation(['home', 'common'])
  return (
    <div className={styles.tickets} role="status" aria-label={t('tonight.tickets.loading')}>
      {Array.from({ length: count }, (_, i) => (
        <TicketSkeleton key={i} />
      ))}
      <NewTicket to="/planner/new" />
    </div>
  )
}
