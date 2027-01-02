import { useTranslation } from 'react-i18next'
import { endpoints } from '../../shared/api/tmdb'
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue'
import { useFetch } from '../../shared/hooks/useFetch'
import { useMinute } from '../../shared/hooks/useMinute'
import { useTmdbLanguage } from '../../shared/hooks/useTmdbLanguage'
import { formatRuntime, getYear } from '../../shared/lib/format'
import type { MovieDetails, SeriesDetails } from '../../types/tmdb'
import { endsAt, firstSentence, type DeckTitle } from '../../utils/deck'
import { overviewOf } from '../../utils/media'
import styles from './Tonight.module.css'

/** Turning the deck quickly asks only about the card it stops at. */
const PAUSE_MS = 250

/**
 * The title in front in words: year, who made it, how long it is, when it would end, and one
 * sentence why. The same request as the title's own page makes, so that page opens at once.
 */
export default function Caption({ title }: { title: DeckTitle }) {
  const { t } = useTranslation(['home', 'common'])
  const language = useTmdbLanguage()
  const now = useMinute()
  const settled = useDebouncedValue(`${title.mediaType}/${title.id}`, PAUSE_MS)
  const isSettled = settled === `${title.mediaType}/${title.id}`
  const isMovie = title.mediaType === 'movie'
  const movie = useFetch<MovieDetails>(
    isSettled && isMovie ? endpoints.movieDetails(title.id, language) : null,
  )
  const series = useFetch<SeriesDetails>(
    isSettled && !isMovie ? endpoints.seriesDetails(title.id, language) : null,
  )

  const year = getYear(title.date)
  let facts = [year]
  if (movie.data) {
    const { runtime, credits } = movie.data
    facts = [
      year,
      credits.crew.find((person) => person.job === 'Director')?.name ?? null,
      formatRuntime(runtime),
      runtime ? t('tonight.until', { time: endsAt(now, runtime) }) : null,
    ]
  } else if (series.data) {
    const length = formatRuntime(series.data.episode_run_time[0])
    facts = [
      year,
      t('common:count.seasons', { count: series.data.number_of_seasons }),
      length && t('tonight.episode', { time: length }),
    ]
  }
  const details = movie.data ?? series.data
  const why =
    title.why ?? (details && (details.tagline.trim() || firstSentence(overviewOf(details))))

  return (
    <div className={styles.caption} aria-live="polite">
      <h1>{title.title}</h1>
      <p className={styles.facts}>{facts.filter(Boolean).join(', ')}</p>
      <p className={styles.why}>{why}</p>
    </div>
  )
}
