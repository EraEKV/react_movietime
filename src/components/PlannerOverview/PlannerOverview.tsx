import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useSearchParams } from 'react-router'
import { useAuth } from '../../hooks/useAuth'
import { usePlanActions, usePlanner, useUpcoming } from '../../hooks/usePlanner'
import { usePosterTint } from '../../hooks/usePosterTint'
import { useTheme } from '../../hooks/useTheme'
import { useMediaQuery } from '../../shared/hooks/useMediaQuery'
import { useTimedState } from '../../shared/hooks/useTimedState'
import { noticeFromState } from '../../shared/lib/notice'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import IconButton from '../../shared/ui/IconButton/IconButton'
import SegmentedControl from '../../shared/ui/SegmentedControl/SegmentedControl'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import StateTicket from '../../shared/ui/StateTicket/StateTicket'
import Toast from '../../shared/ui/Toast/Toast'
import type { PlannedSession } from '../../types/plan'
import {
  addDays,
  formatDay,
  formatMonth,
  localToday,
  monthKey,
  monthOf,
  parseMonthKey,
  relativeDay,
  shiftMonth,
  type MonthRef,
} from '../../utils/calendar'
import { chipTitle } from '../../utils/calendarItems'
import { bookingsOf } from '../../utils/conflicts'
import { dropInfo } from '../../utils/dropInfo'
import { planErrorMessage, sessionPoster } from '../../utils/planner'
import type { DropHint } from '../CalendarMonth/CalendarMonth'
import PlanTickets from './PlanTickets'
import NextSession, { RunningPlans } from './NextSession'
import styles from './PlannerOverview.module.css'
import PosterMonth from './PosterMonth'
import Week from './Week'

const DAYS_AHEAD = 30

const byClock = (a: PlannedSession, b: PlannedSession) =>
  `${a.session.date} ${a.session.time}`.localeCompare(`${b.session.date} ${b.session.time}`)

/**
 * Plans: the nearest evening over the whole top of the page, then seven days of tickets or a
 * month of posters. The view and the month live in the address.
 */
export default function PlannerOverview() {
  const { t } = useTranslation(['planner', 'common'])
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const passed = noticeFromState(location.state)
  const [toast, showToast] = useTimedState<{ text: string; error?: boolean }>(
    6000,
    passed ? { text: passed } : null,
  )
  const { theme } = useTheme()
  const { user } = useAuth()
  const wide = useMediaQuery('(min-width: 1024px)')
  const actions = usePlanActions()
  const asMonth = params.get('view') === 'month' || params.has('month')
  const month: MonthRef = parseMonthKey(params.get('month')) ?? monthOf(localToday())
  const { plans, grid, today, visible } = usePlanner(month)
  const upcoming = useUpcoming(DAYS_AHEAD)
  // By the clock: two evenings of one day stand in the order they are watched.
  const sessions = useMemo(() => upcoming.sessions?.toSorted(byClock) ?? null, [upcoming.sessions])
  const posters = useMemo(
    () =>
      Object.fromEntries(
        (sessions ?? []).map((s) => [s.plan.id, sessionPoster(s.plan, s.session.units)]),
      ),
    [sessions],
  )
  const next = sessions?.find(({ session }) => session.status === 'pending') ?? null
  const poster = next && sessionPoster(next.plan, next.session.units)
  usePosterTint(next ? poster : sessions ? null : undefined, [], theme)
  const bookings = useMemo(() => bookingsOf(sessions ?? []), [sessions])

  const setView = (changes: Record<string, string | null>) => {
    const search = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) {
      if (value) search.set(name, value)
      else search.delete(name)
    }
    setParams(search, { replace: true, preventScrollReset: true })
  }
  const goMonth = (by: number) => {
    const target = shiftMonth(month, by)
    const current = monthKey(target) === monthKey(monthOf(today))
    setView({ view: 'month', month: current ? null : monthKey(target) })
  }

  async function move(item: PlannedSession, date: string) {
    try {
      await actions.reschedule(item.plan, item.session, date, false)
      const day = formatDay(date, { weekday: 'short', month: 'short', day: 'numeric' })
      showToast({ text: t('moved', { title: chipTitle(item.plan), date: day }) })
    } catch (error) {
      showToast({ text: planErrorMessage(error), error: true })
    }
  }

  function hint(item: PlannedSession, date: string): DropHint {
    const day = formatDay(date, { weekday: 'short', month: 'long', day: 'numeric' })
    const { after, overlaps } = dropInfo(item, date, sessions ?? [], bookings)
    const clash = overlaps[0]
    if (clash) {
      return {
        warning: true,
        text: t('dropHint.overlap', {
          day,
          title: clash.title,
          from: clash.from,
          to: clash.to,
        }),
      }
    }
    return { text: after ? t('dropHint.after', { day, title: after }) : day }
  }

  if (plans.status === 'error') {
    return (
      <>
        <title>{t('pageTitle')}</title>
        <h1 className="sr-only">{t('title')}</h1>
        <ErrorState title={t('loadError')} body={t('loadErrorBody')} onRetry={plans.retry} />
      </>
    )
  }
  if (plans.status === 'success' && plans.plans.length === 0) {
    return (
      <>
        <title>{t('pageTitle')}</title>
        <StateTicket
          mode="whole"
          top={t('empty.top')}
          word={t('empty.word')}
          bottom={t('empty.bottom')}
          stub={t('empty.stub')}
          number="1"
          title={t('empty.title')}
          text={t('empty.text')}
          actions={
            <>
              <ButtonLink to="/planner/new" variant="primary" size="lg" icon="plus">
                {t('newPlan')}
              </ButtonLink>
              <ButtonLink to="/catalog" size="lg" icon="search">
                {t('empty.find')}
              </ButtonLink>
            </>
          }
        />
        {toast && <Toast icon="check">{toast.text}</Toast>}
      </>
    )
  }

  const week = sessions?.filter(
    ({ session }) =>
      session.date >= today && session.date <= addDays(today, 6) && session.status !== 'skipped',
  )
  const failed = asMonth ? visible.status === 'error' : upcoming.status === 'error'
  let schedule
  if (failed) {
    schedule = (
      <ErrorState
        title={t('scheduleError')}
        body={t('scheduleErrorBody')}
        onRetry={asMonth ? visible.retry : upcoming.retry}
        headingLevel="h3"
      />
    )
  } else if (asMonth) {
    schedule = visible.sessions ? (
      <PosterMonth
        month={month}
        days={grid}
        today={today}
        sessions={visible.sessions
          .filter(({ session }) => session.status !== 'skipped')
          .toSorted(byClock)}
      />
    ) : (
      <Skeleton height={640} radius="lg" />
    )
  } else if (!week) {
    schedule = <Skeleton height={wide ? 480 : 320} radius="lg" />
  } else if (wide) {
    schedule = (
      <Week
        from={today}
        today={today}
        sessions={week}
        onMove={(item, date) => void move(item, date)}
        hint={hint}
      />
    )
  } else {
    // Phones and tablets: a strip of days and the tickets of all coming evenings in a list.
    schedule = <PlanTickets sessions={sessions ?? []} today={today} user={user} />
  }

  return (
    <div className={styles.page}>
      <title>{t('pageTitle')}</title>
      {sessions || !plans.plans ? (
        <NextSession
          item={next}
          known={
            sessions
              ?.filter(({ plan }) => plan.id === next?.plan.id)
              .map(({ session }) => session) ?? []
          }
          plans={plans.plans ?? []}
          posters={posters}
          today={today}
          onMessage={(text, error) => showToast({ text, error })}
        />
      ) : (
        <div className={styles.coverRoom} data-cover aria-hidden="true" />
      )}

      <section className={styles.schedule} aria-label={t('scheduleTitle')}>
        <header className={styles.toolbar}>
          {asMonth ? (
            <div className={styles.monthName}>
              <IconButton
                icon="chevron-left"
                label={t('common:calendar.previousMonth')}
                onClick={() => goMonth(-1)}
              />
              <h2 aria-live="polite">{formatMonth(month)}</h2>
              <IconButton
                icon="chevron-right"
                label={t('common:calendar.nextMonth')}
                onClick={() => goMonth(1)}
              />
            </div>
          ) : (
            <h2>{t('week.title')}</h2>
          )}
          <div className={styles.tools}>
            <SegmentedControl
              label={t('week.view')}
              value={asMonth ? 'month' : 'week'}
              onChange={(view) => setView({ view: view === 'month' ? 'month' : null, month: null })}
              options={[
                { value: 'week', label: t('week.week') },
                { value: 'month', label: t('week.month') },
              ]}
            />
            <ButtonLink to="/planner/new" variant="primary" icon="plus">
              {t('newPlan')}
            </ButtonLink>
          </div>
        </header>
        {schedule}
        {!asMonth && week?.length === 0 && next && (
          <p className={styles.note}>
            {t('week.nextOn', { day: relativeDay(next.session.date, today) })}
          </p>
        )}
        <div className={styles.below}>
          <RunningPlans plans={plans.plans ?? []} posters={posters} />
        </div>
        <footer className={styles.bottom}>
          <p>{t(asMonth ? 'week.monthHint' : 'week.dragHint')}</p>
          <ButtonLink to="/profile/settings#calendar" icon="calendar">
            {t('week.calendar')}
          </ButtonLink>
        </footer>
      </section>
      {toast && <Toast icon={toast.error ? 'alert' : 'check'}>{toast.text}</Toast>}
    </div>
  )
}
