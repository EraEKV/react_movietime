import i18n from '../shared/i18n'
// Pure planner helpers: TMDB episodes → plan units, colours, labels, roles. No React.
import type { AuthUser } from '../types/auth'
import type { LibraryMedia, SeriesProgress } from '../types/library'
import type {
  PlanSession,
  Plan,
  PlanColor,
  PlanDraft,
  PlanRole,
  PlanUnit,
  ScheduleOptions,
  Weekday,
} from '../types/plan'
import type { RawSeason } from '../types/tmdb'
import { WEEK_ORDER, weekdayOf, weekdayShort } from './calendar'
import { watchedUpTo, type SeasonSize } from './library'
import type { MediaKey } from '../types/media'
import { mediaKey } from './media'
import { othersIn } from './sharing'

/** When TMDB knows neither the episode nor the series runtime. */
export const DEFAULT_RUNTIME = 45

/**
 * Every aired episode of the regular seasons, in order. Specials (season 0) are left out,
 * and so are episodes without an air date or airing after `today`: you can't plan to watch
 * what doesn't exist yet. `ordinal` follows the library's progress count (watchedUpTo).
 */
export function episodesToUnits(
  seriesId: number,
  seasons: RawSeason[],
  sizes: SeasonSize[],
  fallbackRuntime: number | null,
  today: string,
): PlanUnit[] {
  return seasons
    .filter((s) => s.season_number > 0)
    .toSorted((a, b) => a.season_number - b.season_number)
    .flatMap((season) =>
      season.episodes
        .filter((e) => e.air_date && e.air_date <= today)
        .map((e) => ({
          mediaKey: mediaKey('tv', seriesId),
          title: e.name,
          season: e.season_number,
          episode: e.episode_number,
          ordinal: watchedUpTo(sizes, e.season_number, e.episode_number),
          runtime: e.runtime || fallbackRuntime || DEFAULT_RUNTIME,
          media: null,
        })),
    )
}

/** A movie of a list as one unit. */
export function movieToUnit(media: LibraryMedia): PlanUnit {
  return {
    mediaKey: mediaKey('movie', media.tmdbId),
    title: media.title,
    season: null,
    episode: null,
    ordinal: null,
    runtime: media.runtime || DEFAULT_RUNTIME * 2,
    media,
  }
}

/** Index of the first unit after the library progress ("continue"); 0 without progress. */
export function continueIndex(units: PlanUnit[], progress: SeriesProgress | null): number {
  if (!progress) return 0
  const index = units.findIndex((u) => (u.ordinal ?? 0) > progress.watchedEpisodes)
  return index === -1 ? units.length : index
}

export const PLAN_COLORS: PlanColor[] = [1, 2, 3, 4, 5, 6]

/**
 * Colours go in creation order (design): the first one no active plan uses, or — with six
 * or more plans — the next one in the cycle.
 */
export function nextPlanColor(plans: Pick<Plan, 'color' | 'status'>[]): PlanColor {
  const used = new Set(plans.filter((p) => p.status === 'active').map((p) => p.color))
  return PLAN_COLORS.find((c) => !used.has(c)) ?? PLAN_COLORS[plans.length % 6] ?? 1
}

export const isPlanColor = (value: unknown): value is PlanColor =>
  PLAN_COLORS.some((c) => c === value)

/**
 * "Mon, Wed, Fri at 21:00" — weekdays in display order (Monday first). Weekdays with their
 * own time form their own group: "Sat, Sun at 21:00 · Fri at 22:30".
 */
export function scheduleLabel(
  options: Pick<ScheduleOptions, 'weekdays' | 'time' | 'times'>,
): string {
  const days = WEEK_ORDER.filter((d) => options.weekdays.includes(d))
  const groups = new Map<string, Weekday[]>()
  for (const day of days) {
    const time = options.times?.[day] ?? options.time
    groups.set(time, [...(groups.get(time) ?? []), day])
  }
  // The usual time first, then the other times in the order the days come.
  const ordered = [...groups].toSorted(
    ([a], [b]) => Number(b === options.time) - Number(a === options.time),
  )
  return ordered
    .map(([time, group]) => {
      const text =
        group.length === 7
          ? i18n.t('planner:everyDay')
          : group.map((day) => weekdayShort(day)).join(', ')
      return i18n.t('planner:scheduleAt', { days: text, time })
    })
    .join(' · ')
}

/** "Mon, Wed" or "every day". */
export const scheduleDays = ({ weekdays }: Pick<ScheduleOptions, 'weekdays'>): string =>
  weekdays.length === 7
    ? i18n.t('planner:everyDay')
    : WEEK_ORDER.filter((day) => weekdays.includes(day))
        .map((day) => weekdayShort(day))
        .join(', ') || '—'

/** 0…1 for the progress ring and bar. */
export const planProgress = (plan: Pick<Plan, 'doneUnits' | 'totalUnits'>) =>
  plan.totalUnits > 0 ? Math.min(1, plan.doneUnits / plan.totalUnits) : 0

/** Owners and editors mark, skip and move sessions; viewers and link visitors only look. */
export const canEditSessions = (role: PlanRole) => role === 'owner' || role === 'editor'

/** "episode"/"movie" by plan kind. */
export const unitWord = (plan: Pick<Plan, 'kind'>, count: number) =>
  i18n.t(plan.kind === 'series' ? 'count.episodes' : 'count.movies', { count })

/** A single movie on one evening: a plan of one session, no recurrence. */
export function moviePlanDraft(media: LibraryMedia, date: string, time: string): PlanDraft {
  return {
    title: media.title.slice(0, 120),
    kind: 'movie',
    media: null,
    sourceListId: null,
    // The weekday is only there to satisfy the schedule: one unit makes one session.
    options: { startDate: date, weekdays: [weekdayOf(date)], time, perSession: 1, from: null },
    units: [movieToUnit(media)],
  }
}

/** Poster of a session: the movie's own, or the series'. */
export const sessionPoster = (plan: Pick<Plan, 'media'>, units: PlanUnit[]) =>
  units[0]?.media?.posterPath ?? plan.media?.posterPath ?? null

/** A Firestore write error → a sentence for the user. */
export function planErrorMessage(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null
  if (code === 'permission-denied') return i18n.t('planner:errors.permission')
  if (code === 'not-found') return i18n.t('planner:errors.notFound')
  if (error instanceof Error && error.name === 'PlanError') return error.message
  return i18n.t('errors.saveFailed')
}

/** An error whose message is meant for the user (no episodes left, empty list…). */
export class PlanError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PlanError'
  }
}

/** Where a plan starts (stepper step 2). */
export type StartChoice =
  | { mode: 'continue' }
  | { mode: 'beginning' }
  | { mode: 'episode'; season: number; episode: number }
  | { mode: 'movie'; index: number }

/** Index of the first unit the plan includes for a start choice. */
export function startIndexOf(
  units: PlanUnit[],
  progress: SeriesProgress | null,
  choice: StartChoice,
): number {
  if (choice.mode === 'beginning') return 0
  if (choice.mode === 'continue') return continueIndex(units, progress)
  if (choice.mode === 'movie') return Math.min(Math.max(choice.index, 0), units.length)
  const index = units.findIndex((u) => u.season === choice.season && u.episode === choice.episode)
  return index === -1 ? 0 : index
}

/** Default plan name: "Breaking Bad", "Breaking Bad — from S2E7", "Comfort movies marathon". */
export function defaultPlanTitle(
  kind: 'series' | 'list',
  name: string,
  first: PlanUnit | undefined,
): string {
  if (kind === 'list') return i18n.t('planner:defaultTitle.marathon', { name }).slice(0, 120)
  if (!first || first.season === null || first.episode === null) return name.slice(0, 120)
  if (first.season === 1 && first.episode === 1) return name.slice(0, 120)
  return i18n
    .t('planner:defaultTitle.from', { name, code: `S${first.season}E${first.episode}` })
    .slice(0, 120)
}

/** 17:00 … 23:30 every half hour, plus the current value if it's something else. */
export function timeOptions(current: string) {
  const times: string[] = []
  for (let h = 17; h <= 23; h++) times.push(`${h}:00`, `${h}:30`)
  if (!times.includes(current)) times.push(current)
  return times.toSorted().map((t) => ({ value: t, label: t }))
}

/**
 * What a plan remembers about its source in `sourceListId`. A list plan stores the list id;
 * a collection marathon stores "collection:<tmdb id>" and a director's marathon
 * "person:<tmdb id>" (the field is a plain string that nothing resolves, and the rules only
 * ask for a string on list plans). Series plans keep null.
 */
export function sourceIdOf(
  pick: { kind: 'series' | 'movie' | 'list' | 'collection' | 'person'; id: number | string } | null,
): string | null {
  if (!pick || pick.kind === 'series' || pick.kind === 'movie') return null
  return pick.kind === 'collection' || pick.kind === 'person'
    ? `${pick.kind}:${pick.id}`
    : String(pick.id)
}

/**
 * A marathon in the order the user chose: `order` lists media keys, first to last. Units it
 * doesn't mention (the source changed, a film appeared) keep their own order after the
 * listed ones, and keys that are no longer in the source are ignored. `null` = as loaded.
 */
export function applyOrder(units: PlanUnit[], order: MediaKey[] | null): PlanUnit[] {
  if (!order) return units
  const rank = new Map(order.map((key, index) => [key, index]))
  const unknown = order.length
  return units
    .map((unit, index) => ({ unit, index }))
    .sort(
      (a, b) =>
        (rank.get(a.unit.mediaKey) ?? unknown) - (rank.get(b.unit.mediaKey) ?? unknown) ||
        a.index - b.index,
    )
    .map(({ unit }) => unit)
}

/**
 * The order after dropping `movedKey` where `overKey` is: the film takes that place and the
 * ones in between shift by one (what a sortable list shows while dragging). Unknown keys
 * change nothing.
 */
export function moveUnit(units: PlanUnit[], movedKey: MediaKey, overKey: MediaKey): MediaKey[] {
  const keys = units.map((unit) => unit.mediaKey)
  const from = keys.indexOf(movedKey)
  const to = keys.indexOf(overKey)
  if (from === -1 || to === -1 || from === to) return keys
  const [moved] = keys.splice(from, 1)
  if (moved) keys.splice(to, 0, moved)
  return keys
}

/** True when the units are in the same order as the source gave them. */
export function isSourceOrder(units: PlanUnit[], source: PlanUnit[]): boolean {
  return units.length === source.length && units.every((u, i) => u.mediaKey === source[i]?.mediaKey)
}

/** One-tap day sets for the schedule step; Weekday numbers are Date.getDay() (0 = Sunday). */
export type WeekdayPresetKey = 'everyday' | 'workdays' | 'weekends' | 'monWedFri' | 'tueThu'

export const WEEKDAY_PRESETS: { key: WeekdayPresetKey; days: Weekday[] }[] = [
  { key: 'everyday', days: [0, 1, 2, 3, 4, 5, 6] },
  { key: 'workdays', days: [1, 2, 3, 4, 5] },
  { key: 'weekends', days: [0, 6] },
  { key: 'monWedFri', days: [1, 3, 5] },
  { key: 'tueThu', days: [2, 4] },
]

export const sameDays = (a: Weekday[], b: Weekday[]) =>
  a.length === b.length && a.every((day) => b.includes(day))

/** What a ticket says on its stub: "2×04" for an episode, "M·04" for the fourth film evening. */
export function stubOf(session: Pick<PlanSession, 'units' | 'index'>) {
  const unit = session.units[0]
  const two = (value: number) => String(value).padStart(2, '0')
  return unit?.season != null && unit.episode != null
    ? { isEpisode: true, number: `${unit.season}×${two(unit.episode)}` }
    : { isEpisode: false, number: `M·${two(session.index + 1)}` }
}

/** Everybody else on a plan, by name. */
export function companyOf(plan: Plan, user: AuthUser | null): string[] {
  const members = othersIn(plan, user).map((member) => member.name)
  return plan.ownerUid === user?.uid ? members : [plan.ownerName, ...members]
}

/** Minutes until a session starts, in the time of this device; negative once it has begun. */
export const untilSession = (session: Pick<PlanSession, 'date' | 'time'>, now: number): number =>
  Math.round((new Date(`${session.date}T${session.time}:00`).getTime() - now) / 60_000)
