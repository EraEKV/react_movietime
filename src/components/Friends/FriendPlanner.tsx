import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriendPlanner } from '../../hooks/usePlanner'
import { useMediaQuery } from '../../shared/hooks/useMediaQuery'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import { formatMonth, localToday, monthOf } from '../../utils/calendar'
import { isCollectionPlan, toCalendarItem } from '../../utils/calendarItems'
import CalendarMonth from '../CalendarMonth/CalendarMonth'
import Agenda from '../Planner/Agenda'
import MonthNav from '../Planner/MonthNav'
import { ActivePlans } from '../Planner/PlanSide'
import type { FriendTabProps } from './FriendLists'
import styles from './Friends.module.css'

/** A friend's month, drawn like my own planner, only to look at. */
export default function FriendPlanner({ uid, name, close }: FriendTabProps) {
  const { t } = useTranslation(['friends', 'planner'])
  const [month, setMonth] = useState(() => monthOf(localToday()))
  const { plans, grid, today, visible } = useFriendPlanner(uid, close, month)
  const tablet = useMediaQuery('(min-width: 768px)')
  const desktop = useMediaQuery('(min-width: 1024px)')

  if (plans.status === 'error' || visible.status === 'error') {
    return (
      <ErrorState
        title={t('page.plansError')}
        headingLevel="h3"
        onRetry={() => {
          plans.retry()
          visible.retry()
        }}
      />
    )
  }
  if (plans.data?.length === 0) {
    return (
      <EmptyState
        icon="calendar"
        title={t(close ? 'page.noPlans' : 'page.noPublicPlans')}
        body={close ? undefined : t('page.publicHint', { name })}
        headingLevel="h3"
      />
    )
  }
  const sessions = visible.sessions?.filter((s) => !isCollectionPlan(s.plan)) ?? null

  return (
    <div className={styles.planner}>
      <section className={styles.calendar} aria-label={t('page.planner')}>
        <MonthNav month={month} today={today} onChange={setMonth} />
        {!sessions ? (
          <Skeleton height={tablet ? 640 : 320} radius="md" />
        ) : tablet ? (
          <CalendarMonth
            label={t('planner:sessionsIn', { month: formatMonth(month) })}
            month={month}
            days={grid}
            today={today}
            compact={!desktop}
            items={sessions.map((item) => toCalendarItem(item))}
          />
        ) : (
          <Agenda sessions={sessions} today={today} month={month} />
        )}
      </section>
      <ActivePlans plans={plans.data} readOnly />
    </div>
  )
}
