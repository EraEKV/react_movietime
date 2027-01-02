import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { useFriends } from '../../hooks/useFriends'
import { useInvitePeople } from '../../hooks/useInvitePeople'
import { usePlanDraft } from '../../hooks/usePlanDraft'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import Banner from '../../shared/ui/Banner/Banner'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import type { Invitee } from '../../types/sharing'
import { addDays, formatDay, weekStart } from '../../utils/calendar'
import { listNames } from '../../utils/friends'
import { scheduleDays } from '../../utils/planner'
import { PreviewStep } from '../Planner/PlanPreview'
import TallTicket from '../Ticket/TallTicket'
import styles from './PlanForm.module.css'
import WhatPart from './WhatPart'
import WhenPart from './WhenPart'
import WhoPart from './WhoPart'

const TWO_WEEKS = 14
const NOBODY: Invitee[] = []

/**
 * A new plan on one screen: what, when, with whom. The ticket and the first two weeks beside
 * them follow every change, so there is nothing to confirm step by step.
 */
export default function PlanForm() {
  const { t } = useTranslation(['planner', 'common'])
  const navigate = useNavigate()
  const draft = usePlanDraft(true)
  const invite = useInvitePeople()
  const [params] = useSearchParams()
  const { friends } = useFriends()
  // "Invite to watch" on a friend's card: that friend is chosen already, until taken out.
  const asked = friends?.find((friend) => friend.uid === params.get('with'))
  const [chosen, setPeople] = useState<Invitee[] | null>(null)
  const people = chosen ?? (asked?.card ? [{ uid: asked.uid, name: asked.card.name }] : NOBODY)
  const [evenings, setEvenings] = useState(false)
  const [inviting, setInviting] = useState(false)
  const { loaded, isMovie, isList, sessions, summary, today, saving } = draft

  async function create() {
    const plan = await draft.create()
    if (!plan) return
    setInviting(true)
    const failed = await invite(plan.id, draft.title, people)
    const email = people.find((person) => 'email' in person && !failed.includes(person))
    void navigate(`/planner/${plan.id}`, {
      replace: true,
      state: {
        notice:
          failed.length > 0
            ? t('one.inviteFailed', {
                names: listNames(
                  failed.map((person) => ('email' in person ? person.email : person.name)),
                  3,
                ),
              })
            : plan.notice,
        // No letters are sent, so the plan page shows the link for that address.
        ...(email && 'email' in email && { linkFor: email.email }),
      },
    })
  }

  const count = isMovie ? 1 : sessions.length
  const lastDay = isMovie ? draft.movieDate : summary.finishDate
  const dayName = (day: string) => formatDay(day, { month: 'long', day: 'numeric' })
  const total = loaded && count > 0 ? t('one.evenings', { count }) : t('one.noEvenings')
  const last =
    loaded && lastDay && count > 0
      ? t(isMovie ? 'one.onDay' : 'one.lastDay', { day: dayName(lastDay) })
      : ''
  const first = weekStart(draft.pick && !isMovie ? (summary.firstDate ?? today) : draft.movieDate)
  const busy = new Set(isMovie ? [draft.movieDate] : sessions.map((session) => session.date))
  const weeks = Array.from({ length: TWO_WEEKS }, (_, i) => addDays(first, i))
  const clashes = Object.keys(draft.overlaps).length
  const working = saving || inviting

  const submit = (
    <Button
      variant="primary"
      size="lg"
      disabled={!draft.ready}
      loading={working}
      onClick={() => void create()}
    >
      {t('one.create')}
    </Button>
  )

  return (
    <div className={styles.page}>
      <title>{t('new.pageTitle')}</title>
      <ButtonLink to="/planner" variant="ghost" icon="chevron-left" className={styles.back}>
        {t('title')}
      </ButtonLink>
      <h1 className={styles.heading}>{t('one.heading')}</h1>

      <div className={styles.grid}>
        <div className={styles.parts}>
          <Part number={1} title={t('one.what')}>
            <WhatPart draft={draft} />
          </Part>
          <Part number={2} title={t('one.when')}>
            <WhenPart key={draft.kind} draft={draft} />
          </Part>
          <Part number={3} title={t('one.who')}>
            <WhoPart people={people} onChange={setPeople} />
          </Part>
          {loaded && !isMovie && sessions.length > 0 && (
            <section className={styles.part}>
              <Button
                icon={evenings ? 'check' : 'edit'}
                aria-expanded={evenings}
                className={styles.startToggle}
                onClick={() => setEvenings(!evenings)}
              >
                {t(evenings ? 'one.eveningsDone' : 'one.eveningsEdit')}
              </Button>
              {evenings && (
                <PreviewStep
                  title={draft.customTitle ?? draft.title}
                  onTitleChange={draft.setCustomTitle}
                  titleError={draft.title.length === 0 ? t('new.nameRequired') : null}
                  summary={summary}
                  sessions={sessions}
                  name={draft.name}
                  color={draft.color}
                  today={today}
                  movies={isList}
                  onMove={draft.reorderFilms}
                  onRemove={draft.removeFilm}
                  onMoveSession={draft.moveSession}
                  onRetime={draft.retimeSession}
                  overlaps={draft.overlaps}
                  canMoveSession={draft.canMoveSession}
                  onReset={draft.edited ? draft.resetEdits : undefined}
                />
              )}
            </section>
          )}
        </div>

        <aside className={styles.side} aria-label={t('preview.live')}>
          <TallTicket
            imageUrl={imageUrl(draft.posterPath, 'w500')}
            icon={isMovie ? 'film' : 'tv'}
            kind={
              isMovie
                ? t('common:title.movie')
                : isList
                  ? `${t('one.shelf')}, ${t('common:count.movies', { count: draft.units.length })}`
                  : loaded
                    ? `${t('source.series')}, ${t('common:count.episodes', { count: draft.units.length })}`
                    : t('source.series')
            }
            title={draft.name || t('preview.pickFirst')}
            facts={[
              {
                label: t('one.when'),
                value: isMovie ? dayName(draft.movieDate) : scheduleDays(draft.options),
              },
              {
                label: t('schedule.time'),
                value: isMovie
                  ? draft.movieTime
                  : draft.options.times
                    ? t('one.ownTime')
                    : draft.options.time,
              },
            ]}
            total={total}
            note={last}
          />
          <div className={styles.weeks}>
            <b>{t('one.twoWeeks')}</b>
            <ol>
              {weeks.map((day) => (
                <li key={day} className={cx(loaded && busy.has(day) && styles.busy)}>
                  {Number(day.slice(-2))}
                </li>
              ))}
            </ol>
            <span>
              {formatDay(first, { month: 'short', day: 'numeric' })} –{' '}
              {formatDay(weeks.at(-1) ?? first, { month: 'short', day: 'numeric' })}
            </span>
          </div>
          {clashes > 0 && (
            <Banner tone="warning" icon="alert">
              {t('one.clashes', { count: clashes })}
            </Banner>
          )}
          {draft.saveError && (
            <div role="alert">
              <Banner tone="warning" icon="alert">
                {draft.saveError}
              </Banner>
            </div>
          )}
          <div className={styles.submit}>{submit}</div>
          <p className={styles.hint}>{t('one.moveLater')}</p>
        </aside>
      </div>

      {/* Phones: always at hand, in the place of the tab bar. */}
      <div className={styles.bar} data-bottom-bar>
        <span>
          <b>{total}</b>
          {last}
        </span>
        {submit}
      </div>
    </div>
  )
}

function Part({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className={styles.part} aria-labelledby={`part-${number}`}>
      <h2 id={`part-${number}`}>
        <i aria-hidden="true">{number}</i>
        {title}
      </h2>
      {children}
    </section>
  )
}
