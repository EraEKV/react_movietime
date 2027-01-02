import { useTranslation } from 'react-i18next'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { ScheduleOptions, Weekday } from '../types/plan'
import type { MediaKey } from '../types/media'
import { isDay, localToday, weekdayOf } from '../utils/calendar'
import { findConflicts, type Booking } from '../utils/conflicts'
import { offlineMessage } from '../utils/listErrors'
import { mediaKey } from '../utils/media'
import {
  defaultPlanTitle,
  moviePlanDraft,
  nextPlanColor,
  applyOrder,
  isSourceOrder,
  planErrorMessage,
  sourceIdOf,
  startIndexOf,
  type StartChoice,
} from '../utils/planner'
import {
  applyMoves,
  applyTimes,
  canMoveTo,
  marathonMoves,
  moveFilmTo,
  removeFilm,
  sessionKey,
  type Moves,
  type Times,
} from '../utils/previewEdits'
import { buildSchedule, planSummary, scheduleProblem, timeOn, unitsLabel } from '../utils/schedule'
import { useLibraryEntry } from './useLibrary'
import { useListAuthor } from './useLists'
import { loadPlannerService, useBookedSessions, usePlans } from './usePlanner'
import { usePlanSource, type PickerKind, type SourcePick } from './usePlanSource'

/**
 * ?series=1396, ?movie=603, ?list=abc, ?collection=10 or ?person=525 from the entry points ("Plan watching",
 * "Plan a marathon", "Continue", a director's page).
 */
function pickFromUrl(params: URLSearchParams): SourcePick | null {
  const series = Number(params.get('series'))
  if (Number.isInteger(series) && series > 0) {
    return { kind: 'series', id: series, title: '', posterPath: null }
  }
  const movie = Number(params.get('movie'))
  if (Number.isInteger(movie) && movie > 0) {
    return { kind: 'movie', id: movie, title: '', posterPath: null }
  }
  const collection = Number(params.get('collection'))
  if (Number.isInteger(collection) && collection > 0) {
    return { kind: 'collection', id: collection, title: '', posterPath: null }
  }
  const person = Number(params.get('person'))
  if (Number.isInteger(person) && person > 0) {
    return { kind: 'person', id: person, title: '', posterPath: null }
  }
  const list = params.get('list')
  return list ? { kind: 'list', id: list, title: '', posterPath: null } : null
}

/** Mon/Wed/Fri by default; today's weekday too when it's one of those evenings. */
const DEFAULT_DAYS: Weekday[] = [1, 3, 5]

/**
 * Everything about a plan that doesn't exist yet: what is watched, when, and the sessions that
 * come out of it. The pages only show it. `checkOverlaps` looks at the evenings my other plans
 * already take, which opens listeners, so it waits until the schedule is on screen.
 */
export function usePlanDraft(checkOverlaps: boolean) {
  const { t } = useTranslation(['planner', 'common'])
  const [params] = useSearchParams()
  const author = useListAuthor()
  const plans = usePlans()
  const today = localToday()

  const [pick, setPick] = useState<SourcePick | null>(() => pickFromUrl(params))
  const [kind, setKind] = useState<PickerKind>(
    pick?.kind === 'list' ? 'list' : pick?.kind === 'movie' ? 'movie' : 'series',
  )
  // A one-film plan: the evening and the time instead of a schedule.
  // From a free day of the planner; a day that has passed means today.
  const asked = params.get('date')
  const firstDay = isDay(asked) && asked > today ? asked : today
  const [movieDate, setMovieDate] = useState(firstDay)
  const [movieTime, setMovieTime] = useState('21:00')
  const bookings = useBookedSessions(plans.plans, checkOverlaps)
  const [choice, setChoice] = useState<StartChoice>({ mode: 'continue' })
  const [options, setOptions] = useState<ScheduleOptions>({
    startDate: firstDay,
    weekdays: DEFAULT_DAYS.includes(weekdayOf(firstDay))
      ? DEFAULT_DAYS
      : [...DEFAULT_DAYS, weekdayOf(firstDay)].toSorted(),
    time: '21:00',
    perSession: 2,
  })
  // A marathon's films in the order the user dragged them; null = as the source gave them.
  const [order, setOrder] = useState<MediaKey[] | null>(null)
  // Films the user crossed out in the preview, and days they moved sessions to. The moves
  // belong to one schedule: they carry a signature and are ignored once it changes.
  const [dropped, setDropped] = useState<MediaKey[]>([])
  const [edits, setEdits] = useState<{ signature: string; moves: Moves; times: Times } | null>(null)
  const [customTitle, setCustomTitle] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const source = usePlanSource(pick)
  const loaded = source.status === 'success' ? source.data : null
  const entry = useLibraryEntry(pick?.kind === 'series' ? mediaKey('tv', pick.id) : null)
  const progress = entry?.progress ?? null

  const name = loaded?.name || pick?.title || ''
  const posterPath = loaded?.posterPath ?? pick?.posterPath ?? null
  const isMovie = pick?.kind === 'movie'
  // A list and a collection are both movie marathons: one film per evening.
  const isList = pick !== null && pick.kind !== 'series' && !isMovie
  // Movies: one per night. Memoized so the schedule below isn't rebuilt on every render.
  const effective = useMemo<ScheduleOptions>(
    () => (isList ? { ...options, perSession: 1 } : options),
    [isList, options],
  )

  // Everything below is derived from state on each render — no effects to keep in sync.
  const ordered = useMemo(
    () => (loaded ? applyOrder(loaded.units, isList ? order : null) : []),
    [loaded, isList, order],
  )
  // "Continue" on a collection page: ?from= names the film to start with, until the user
  // picks another start themselves.
  const fromId = Number(params.get('from'))
  const fromIndex =
    isList && fromId > 0 ? ordered.findIndex((u) => u.mediaKey === mediaKey('movie', fromId)) : -1
  const startChoice: StartChoice =
    choice.mode === 'continue' && fromIndex >= 0 ? { mode: 'movie', index: fromIndex } : choice
  const start = startIndexOf(ordered, progress, startChoice)
  const units = useMemo(
    () => ordered.slice(start).filter((unit) => !dropped.includes(unit.mediaKey)),
    [ordered, start, dropped],
  )
  const signature = JSON.stringify([effective, startChoice, pick?.kind, pick?.id])
  const moves = useMemo<Moves>(
    () => (edits?.signature === signature ? edits.moves : {}),
    [edits, signature],
  )
  const times = useMemo<Times>(
    () => (edits?.signature === signature ? edits.times : {}),
    [edits, signature],
  )
  const sessions = useMemo(
    () => applyTimes(applyMoves(buildSchedule(units, effective), moves, isList), times, isList),
    [units, effective, moves, times, isList],
  )
  // What is created: the sessions as shaped, and their units in that order.
  const plannedUnits = useMemo(() => sessions.flatMap((s) => s.units), [sessions])
  const edited =
    dropped.length > 0 ||
    Object.keys(moves).length > 0 ||
    Object.keys(times).length > 0 ||
    (isList && loaded !== null && !isSourceOrder(ordered, loaded.units))
  const overlaps = useMemo(() => {
    const found: Record<string, Booking[]> = {}
    for (const session of sessions) {
      const clash = findConflicts(session, bookings)
      if (clash.length > 0) found[sessionKey(session, isList)] = clash
    }
    return found
  }, [sessions, bookings, isList])
  const summary = planSummary(sessions, effective.weekdays)
  const title = (customTitle ?? defaultPlanTitle(isList ? 'list' : 'series', name, units[0])).trim()
  const range =
    units.length && !isMovie
      ? `${unitsLabel(units.slice(0, 1))} → ${unitsLabel(units.slice(-1))}`
      : ''
  const color = nextPlanColor(plans.plans ?? [])
  const problem = scheduleProblem(effective)

  function changePick(next: SourcePick) {
    setPick(next)
    setChoice(next.kind !== 'series' ? { mode: 'movie', index: 0 } : { mode: 'continue' })
    setCustomTitle(null)
    resetEdits()
  }

  function resetEdits() {
    setOrder(null)
    setDropped([])
    setEdits(null)
  }

  /** A marathon edit: films in a new order on new dates, stored as order + custom dates. */
  function commitMarathon(change: { keys: string[]; dates: string[] }, removed?: string) {
    const byKey = new Map(ordered.map((unit) => [unit.mediaKey, unit]))
    const films = change.keys.flatMap((key) => byKey.get(key as MediaKey) ?? [])
    const head = ordered.slice(0, start).map((unit) => unit.mediaKey)
    setOrder([...head, ...films.map((unit) => unit.mediaKey)])
    if (removed) setDropped((list) => [...list, removed as MediaKey])
    setEdits({ signature, moves: marathonMoves(films, change.dates, effective), times })
  }

  const moveSession = (key: string, date: string) => {
    if (!canMoveTo(sessions, key, date, isList, today)) return
    if (isList) return commitMarathon(moveFilmTo(sessions, key, date))
    setEdits({ signature, moves: { ...moves, [key]: date }, times })
  }
  /** A session at its own time; the weekday's usual time needs no entry. */
  const retimeSession = (key: string, time: string) => {
    const session = sessions.find((s) => sessionKey(s, isList) === key)
    if (!session) return
    const { [key]: _, ...rest } = times
    const next = time === timeOn(effective, session.date) ? rest : { ...rest, [key]: time }
    setEdits({ signature, moves, times: next })
  }
  /** A film dragged to another place in the list: the dates stay, the films move. */
  const reorderFilms = (movedKey: string, overKey: string) => {
    const keys = sessions.map((s) => s.units[0]?.mediaKey ?? '')
    const from = keys.indexOf(movedKey as MediaKey)
    const to = keys.indexOf(overKey as MediaKey)
    if (from === -1 || to === -1 || from === to) return
    const [film] = keys.splice(from, 1)
    keys.splice(to, 0, film ?? '')
    commitMarathon({ keys, dates: sessions.map((s) => s.date) })
  }
  /** Saves the plan; null when that failed (`saveError` says why). */
  async function create(): Promise<{ id: string; notice: string } | null> {
    if (!author || !loaded) return null
    if (!navigator.onLine) {
      setSaveError(offlineMessage())
      return null
    }
    setSaving(true)
    setSaveError(null)
    try {
      const service = await loadPlannerService()
      if (isMovie && loaded.media) {
        const id = await service.createPlan(
          author,
          { ...moviePlanDraft(loaded.media, movieDate, movieTime), title },
          color,
        )
        return { id, notice: t('movie.created', { title: loaded.media.title }) }
      }
      const id = await service.createPlan(
        author,
        {
          title,
          kind: isList ? 'list' : 'series',
          media: loaded.media,
          sourceListId: sourceIdOf(pick),
          options: {
            ...effective,
            from:
              units[0]?.season != null && units[0].episode != null
                ? { season: units[0].season, episode: units[0].episode }
                : null,
          },
          units: plannedUnits,
          sessions,
        },
        color,
      )
      const count = t('common:count.sessions', { count: sessions.length })
      return { id, notice: t('new.created', { sessions: count }) }
    } catch (error) {
      setSaving(false)
      setSaveError(planErrorMessage(error))
      return null
    }
  }

  /** Everything a plan needs is there. */
  const ready =
    loaded !== null &&
    title.length > 0 &&
    (isMovie
      ? loaded.units.length > 0 && movieDate >= today
      : problem === null && sessions.length > 0)

  return {
    today,
    author,
    kind,
    setKind,
    pick,
    changePick,
    source,
    loaded,
    name,
    posterPath,
    isMovie,
    isList,
    movieDate,
    setMovieDate,
    movieTime,
    setMovieTime,
    progress,
    ordered,
    startChoice,
    setChoice,
    options: effective,
    setOptions,
    problem,
    units,
    sessions,
    summary,
    range,
    color,
    title,
    customTitle,
    setCustomTitle,
    overlaps,
    edited,
    resetEdits,
    moveSession,
    retimeSession,
    canMoveSession: (key: string, date: string) => canMoveTo(sessions, key, date, isList, today),
    /** Only for a marathon: its films change places or leave. */
    reorderFilms: isList ? reorderFilms : undefined,
    removeFilm: isList
      ? (key: string) => commitMarathon(removeFilm(sessions, key), key)
      : undefined,
    ready,
    saving,
    saveError,
    create,
  }
}
