import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import { LivePreview, PreviewStep } from '../components/Planner/PlanPreview'
import MovieWhenStep from '../components/Planner/MovieWhenStep'
import NewPlan from '../components/NewPlan/NewPlan'
import ScheduleStep from '../components/Planner/ScheduleStep'
import SourceStep from '../components/Planner/SourceStep'
import StartStep from '../components/Planner/StartStep'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import Stepper from '../shared/ui/Stepper/Stepper'
import { usePlanDraft } from '../hooks/usePlanDraft'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import styles from '../components/Planner/Planner.module.css'

const STEP_KEYS = ['steps.pick', 'steps.start', 'steps.schedule', 'steps.preview'] as const
/** One film has no schedule to build: pick it, then say when. */
const MOVIE_STEP_KEYS = ['steps.pick', 'steps.when'] as const

export default function CreatePlanPage() {
  return useNewDesign() ? <NewPlan /> : <PlanWizard />
}

function PlanWizard() {
  const { t } = useTranslation(['planner', 'common'])
  const navigate = useNavigate()
  const [started, setStep] = useState<number | null>(null)
  const draft = usePlanDraft(started === 3)
  // Coming from a title page, the title is already chosen: start on step 2.
  const [first] = useState(draft.pick ? 1 : 0)
  const step = started ?? first
  const { today, kind, setKind, pick, changePick, source, loaded, name, posterPath } = draft
  const { isMovie, isList, movieDate, setMovieDate, movieTime, setMovieTime, progress } = draft
  const { ordered, startChoice, setChoice, options, setOptions, problem, units, sessions } = draft
  const { summary, range, color, title, customTitle, setCustomTitle, saving, saveError } = draft

  const canContinue = (
    isMovie
      ? [loaded !== null && loaded.units.length > 0, movieDate >= today && title.length > 0]
      : [
          loaded !== null && loaded.units.length > 0,
          units.length > 0,
          problem === null && sessions.length > 0,
          title.length > 0,
        ]
  )[step]

  async function handleCreate() {
    const plan = await draft.create()
    if (plan) navigate(`/planner/${plan.id}`, { replace: true, state: { notice: plan.notice } })
  }

  const steps = (isMovie ? MOVIE_STEP_KEYS : STEP_KEYS).map((key) => t(key))
  const errorKey =
    pick?.kind === 'collection'
      ? 'new.collectionError'
      : pick?.kind === 'person'
        ? 'new.personError'
        : isList
          ? 'new.listError'
          : 'new.episodesError'
  const emptyKey =
    pick?.kind === 'collection'
      ? 'new.emptyCollection'
      : pick?.kind === 'person'
        ? 'new.emptyPerson'
        : isList
          ? 'new.emptyList'
          : 'new.emptySeries'
  let body
  if (step === 0) {
    body = (
      <SourceStep
        kind={kind}
        onKindChange={setKind}
        pick={pick?.kind === kind ? pick : null}
        onPick={changePick}
      />
    )
  } else if (source.status === 'error') {
    body = (
      <ErrorState
        title={t(errorKey)}
        body={source.error.message}
        onRetry={source.reload}
        headingLevel="h3"
        secondary={<Button onClick={() => setStep(0)}>{t('new.pickAnother')}</Button>}
      />
    )
  } else if (!loaded) {
    body = (
      <div className={styles.stack} aria-busy="true" aria-label={t('new.loadingEpisodes')}>
        <Skeleton height={72} radius="md" />
        <Skeleton height={72} radius="md" />
        <Skeleton height={72} radius="md" />
      </div>
    )
  } else if (loaded.units.length === 0) {
    body = (
      <Banner tone="warning" icon="alert">
        {t(emptyKey)}
      </Banner>
    )
  } else if (isMovie) {
    body = (
      <MovieWhenStep
        title={customTitle ?? title}
        onTitleChange={setCustomTitle}
        titleError={title.length === 0 ? t('new.nameRequired') : null}
        date={movieDate}
        onDateChange={setMovieDate}
        time={movieTime}
        onTimeChange={setMovieTime}
        today={today}
      />
    )
  } else if (step === 1) {
    body = (
      <StartStep
        kind={isList ? 'list' : 'series'}
        units={ordered}
        progress={progress}
        choice={startChoice}
        onChange={setChoice}
        skipped={loaded.skipped}
      />
    )
  } else if (step === 2) {
    body = (
      <ScheduleStep
        kind={isList ? 'list' : 'series'}
        options={options}
        onChange={setOptions}
        today={today}
        outcome={summary}
      />
    )
  } else {
    body = (
      <PreviewStep
        title={customTitle ?? title}
        onTitleChange={setCustomTitle}
        titleError={title.length === 0 ? t('new.nameRequired') : null}
        summary={summary}
        sessions={sessions}
        name={name}
        color={color}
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
    )
  }

  return (
    <div className={styles.create}>
      <title>{t('new.pageTitle')}</title>
      <ButtonLink to="/planner" variant="ghost" icon="chevron-left" className={styles.back}>
        {t('title')}
      </ButtonLink>
      <h1 className={styles.pageTitle}>{t('new.heading')}</h1>
      <Stepper steps={steps} current={step} />

      <div className={styles.createGrid}>
        <section className={styles.stepCard} aria-labelledby="step-title">
          <h2 id="step-title" className={styles.stepTitle}>
            {steps[step]}
          </h2>
          {body}
        </section>
        <LivePreview
          name={name}
          posterPath={posterPath}
          range={range}
          summary={pick && !isMovie ? summary : null}
        />
      </div>

      {saveError && (
        <Banner tone="warning" icon="alert">
          {saveError}
        </Banner>
      )}

      <div className={styles.stepActions}>
        <Button
          variant="ghost"
          icon="chevron-left"
          disabled={step === 0 || saving}
          onClick={() => setStep(step - 1)}
        >
          {t('new.back')}
        </Button>
        {step < steps.length - 1 ? (
          <Button
            variant="primary"
            iconRight="arrow-right"
            disabled={!canContinue}
            onClick={() => setStep(step + 1)}
          >
            {t('new.continue')}
          </Button>
        ) : (
          <Button
            variant="primary"
            icon="check"
            disabled={!canContinue}
            loading={saving}
            onClick={() => void handleCreate()}
          >
            {isMovie
              ? t('movie.submit')
              : t('new.submit', {
                  sessions: t('common:count.sessions', { count: sessions.length }),
                })}
          </Button>
        )}
      </div>
    </div>
  )
}
