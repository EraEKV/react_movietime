import { translatedOption } from '../shared/i18n'
import { useTranslation } from 'react-i18next'
import { useLocation, useSearchParams } from 'react-router'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import CalendarMonth, { type DropHint } from '../components/CalendarMonth/CalendarMonth'
import EmptyState from '../shared/ui/EmptyState/EmptyState'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import NewPlanner from '../components/NewPlanner/NewPlanner'
import Agenda from '../components/Planner/Agenda'
import MonthNav from '../components/Planner/MonthNav'
import { ActivePlans, TodayCard } from '../components/Planner/PlanSide'
import SegmentedControl from '../shared/ui/SegmentedControl/SegmentedControl'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import Toast from '../shared/ui/Toast/Toast'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import { useMediaQuery } from '../shared/hooks/useMediaQuery'
import { useAuth } from '../hooks/useAuth'
import { usePlanActions, usePlanner } from '../hooks/usePlanner'
import { useMemo } from 'react'
import { useTimedState } from '../shared/hooks/useTimedState'
import type { Plan } from '../types/plan'
import {
  formatDay,
  formatMonth,
  localToday,
  monthKey,
  monthOf,
  parseMonthKey,
  type MonthRef,
} from '../utils/calendar'
import { noticeFromState } from '../shared/lib/notice'
import { canEditSessions, planErrorMessage } from '../utils/planner'
import { chipTitle, isCollectionPlan, toCalendarItem } from '../utils/calendarItems'
import { roleOf } from '../utils/sharing'
import { bookingsOf } from '../utils/conflicts'
import { dropInfo } from '../utils/dropInfo'
import styles from './PlannerPage.module.css'

type Show = 'all' | 'mine' | 'shared'
const SHOWS = [
  translatedOption<Show>('all', 'planner:show.all'),
  translatedOption<Show>('mine', 'planner:show.mine'),
  translatedOption<Show>('shared', 'planner:show.shared'),
]

/**
 * Month calendar of every plan (desktop), compact dots (tablet) or an agenda by day
 * (phones), with Today and active plans alongside. Month and filter live in the URL
 * (?month=2026-11&show=mine), so Back and shared links keep them.
 */
function ClassicPlanner() {
  const { t } = useTranslation(['planner', 'common'])
  const [params, setParams] = useSearchParams()
  const desktop = useMediaQuery('(min-width: 1024px)')
  const tablet = useMediaQuery('(min-width: 768px)')
  const location = useLocation()
  // "Deleted …" / "You left …" arrive from the plan page through history state.
  const passed = noticeFromState(location.state)
  const [toast, showToast] = useTimedState<{ text: string; error?: boolean }>(
    6000,
    passed ? { text: passed } : null,
  )

  // An invalid ?month= falls back to the current month instead of an error.
  const month: MonthRef = parseMonthKey(params.get('month')) ?? monthOf(localToday())
  const { plans, grid, today, visible, todays } = usePlanner(month)
  const { user } = useAuth()
  const actions = usePlanActions()
  const show: Show = SHOWS.some((s) => s.value === params.get('show'))
    ? (params.get('show') as Show) // checked against SHOWS on the line above
    : 'all'

  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === null) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )
  const goMonth = (ref: MonthRef) =>
    setParam('month', monthKey(ref) === monthKey(monthOf(today)) ? null : monthKey(ref))

  const included = (plan: Plan) =>
    show === 'all' || (show === 'shared') === plans.sharedIds.has(plan.id)
  const shownPlans = plans.plans?.filter(included) ?? null
  // Collection marathons are listed in "Active plans" already; their evenings would only
  // crowd the month grid next to the series and films.
  const monthSessions =
    visible.sessions?.filter((s) => included(s.plan) && !isCollectionPlan(s.plan)) ?? null
  // Every plan counts for overlaps, whatever the Mine/Shared filter shows.
  const bookings = useMemo(() => bookingsOf(visible.sessions ?? []), [visible.sessions])
  const todaySessions = todays.sessions?.filter((s) => included(s.plan)) ?? null

  const header = (
    <header className={styles.header}>
      <h1 className={styles.title}>{t('title')}</h1>
      <div className={styles.tools}>
        <SegmentedControl
          label={t('plansLabel')}
          value={show}
          onChange={(value) => setParam('show', value === 'all' ? null : value)}
          options={SHOWS}
        />
        {tablet && (
          <ButtonLink to="/profile/settings#calendar" icon="calendar">
            {t('calendarLink')}
          </ButtonLink>
        )}
        {tablet && (
          <ButtonLink to="/planner/new" variant="primary" icon="plus">
            {t('newPlan')}
          </ButtonLink>
        )}
      </div>
    </header>
  )

  if (plans.status === 'error') {
    return (
      <div className={styles.page}>
        <title>{t('pageTitle')}</title>
        {header}
        <ErrorState title={t('loadError')} body={t('loadErrorBody')} onRetry={plans.retry} />
      </div>
    )
  }

  if (plans.status === 'success' && plans.plans.length === 0) {
    return (
      <div className={styles.page}>
        <title>{t('pageTitle')}</title>
        {header}
        <EmptyState
          icon="calendar"
          title={t('emptyTitle')}
          body={t('emptyBody')}
          actions={
            <>
              <ButtonLink to="/planner/new" variant="primary" icon="plus">
                {t('create')}
              </ButtonLink>
              <ButtonLink to="/series" icon="tv">
                {t('browseSeries')}
              </ButtonLink>
            </>
          }
        />
      </div>
    )
  }

  const monthNav = <MonthNav month={month} today={today} onChange={goMonth} />

  // Drop on another day: that one session moves, later ones stay (the plan page's
  // Reschedule can shift them too).
  async function moveSession(key: string, date: string) {
    const found = monthSessions?.find((s) => `${s.plan.id}/${s.session.id}` === key)
    if (!found) return
    try {
      await actions.reschedule(found.plan, found.session, date, false)
      showToast({
        text: t('moved', {
          title: chipTitle(found.plan),
          date: formatDay(date, { weekday: 'short', month: 'short', day: 'numeric' }),
        }),
      })
    } catch (error) {
      showToast({ text: planErrorMessage(error), error: true })
    }
  }

  function dropHint(key: string, date: string): DropHint | null {
    const moved = monthSessions?.find((s) => `${s.plan.id}/${s.session.id}` === key)
    if (!moved || !visible.sessions) return null
    const { after, overlaps } = dropInfo(moved, date, visible.sessions, bookings)
    const day = formatDay(date, { weekday: 'short', month: 'long', day: 'numeric' })
    const first = overlaps[0]
    if (first) {
      return {
        warning: true,
        text: t('dropHint.overlap', { day, title: first.title, from: first.from, to: first.to }),
      }
    }
    return { text: after ? t('dropHint.after', { day, title: after }) : day }
  }

  let schedule
  if (visible.status === 'error') {
    schedule = (
      <ErrorState
        title={t('scheduleError')}
        body={t('scheduleErrorBody')}
        onRetry={visible.retry}
        headingLevel="h3"
      />
    )
  } else if (!monthSessions) {
    schedule = <Skeleton height={tablet ? 640 : 320} radius="md" />
  } else if (tablet) {
    schedule = (
      <CalendarMonth
        label={t('sessionsIn', { month: formatMonth(month) })}
        month={month}
        days={grid}
        today={today}
        compact={!desktop}
        items={monthSessions.map((item) => {
          const role = roleOf(item.plan, user)
          return toCalendarItem(item, role !== null && canEditSessions(role))
        })}
        onMove={(key, date) => void moveSession(key, date)}
        hint={dropHint}
      />
    )
  } else {
    schedule = <Agenda sessions={monthSessions} today={today} month={month} />
  }

  const side = (
    <div className={styles.side}>
      <TodayCard
        today={today}
        sessions={todaySessions}
        onError={(text) => showToast({ text, error: true })}
      />
      <ActivePlans plans={shownPlans} />
    </div>
  )

  return (
    <div className={styles.page}>
      <title>{t('pageTitle')}</title>
      {header}
      <div className={styles.layout}>
        {!tablet && side}
        <section className={styles.calendar} aria-label={t('scheduleTitle')}>
          {monthNav}
          {schedule}
        </section>
        {tablet && side}
      </div>
      {toast && <Toast icon={toast.error ? 'alert' : 'check'}>{toast.text}</Toast>}
    </div>
  )
}

export default function PlannerPage() {
  return useNewDesign() ? <NewPlanner /> : <ClassicPlanner />
}
