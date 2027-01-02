import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { endpoints, imageUrl } from '../../shared/api/tmdb'
import { useFetch, type FetchState } from '../../shared/hooks/useFetch'
import { getYear } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import SectionLink from '../../shared/ui/SectionHeader/SectionLink'
import SegmentedControl from '../../shared/ui/SegmentedControl/SegmentedControl'
import type { MediaSummary } from '../../types/media'
import type { MovieListItem, Paginated, SeriesListItem } from '../../types/tmdb'
import { KINDS, type Kind } from '../../utils/deck'
import { interleave } from '../../utils/interleave'
import { fromMovie, fromSeries, mediaHref, mediaKey } from '../../utils/media'
import PosterCard from '../PosterCard/PosterCard'
import PosterRow, { PosterRowSkeleton } from '../PosterRow/PosterRow'
import styles from './Tonight.module.css'

const SHOWN = 20
const BY_VOTES = { sortBy: 'vote_count.desc' }

type Movies = FetchState<Paginated<MovieListItem>>
type Series = FetchState<Paginated<SeriesListItem>>

/** Two rows with one switch: what is trending this week and what people always watch. */
export default function WhatsOn({ movies, series }: { movies: Movies; series: Series }) {
  const { t } = useTranslation(['home', 'common'])
  const [kind, setKind] = useState<Kind>('all')
  const popularMovies = useFetch<Paginated<MovieListItem>>(endpoints.discoverMovies(BY_VOTES))
  const popularSeries = useFetch<Paginated<SeriesListItem>>(endpoints.discoverSeries(BY_VOTES))
  const names = {
    all: t('tonight.kind.all'),
    movie: t('tonight.whats.movies'),
    tv: t('tonight.whats.series'),
  }
  const catalog = kind === 'tv' ? '/series' : '/movies'
  return (
    <section className={styles.whats} aria-labelledby="whats-on">
      <header className={styles.whatsHeader}>
        <h2 id="whats-on">{t('tonight.whats.title')}</h2>
        <SegmentedControl
          label={t('tonight.whats.show')}
          value={kind}
          onChange={setKind}
          options={KINDS.map((value) => ({ value, label: names[value] }))}
        />
      </header>
      <Row
        title={t('tonight.whats.trending')}
        to={catalog}
        kind={kind}
        movies={movies}
        series={series}
      />
      <Row
        title={t('tonight.whats.popular')}
        to={`${catalog}?sort=most-voted`}
        kind={kind}
        movies={popularMovies}
        series={popularSeries}
      />
    </section>
  )
}

interface RowProps {
  title: string
  to: string
  kind: Kind
  movies: Movies
  series: Series
}

function Row({ title, to, kind, movies, series }: RowProps) {
  const { t } = useTranslation(['home', 'common'])
  const needed = [kind !== 'tv' && movies, kind !== 'movie' && series].filter((s) => s !== false)
  const films = kind === 'tv' ? [] : (movies.data?.results ?? []).map(fromMovie)
  const shows = kind === 'movie' ? [] : (series.data?.results ?? []).map(fromSeries)
  const items: MediaSummary[] = interleave(films, shows).slice(0, SHOWN)
  const loading = needed.some((state) => state.status === 'loading' || state.status === 'idle')
  return (
    <div>
      <div className={styles.rowHeader}>
        <h3>{title}</h3>
        <SectionLink to={to}>{t('tonight.whats.all')}</SectionLink>
      </div>
      {loading ? (
        <PosterRowSkeleton />
      ) : items.length > 0 ? (
        <PosterRow label={title}>
          {items.map((item) => (
            <li key={mediaKey(item.mediaType, item.id)}>
              <PosterCard
                title={item.title}
                href={mediaHref(item.mediaType, item.id)}
                posterUrl={imageUrl(item.posterPath, 'w342')}
                year={getYear(item.date)}
                rating={item.rating}
                placeholderIcon={item.mediaType === 'movie' ? 'film' : 'tv'}
              />
            </li>
          ))}
        </PosterRow>
      ) : (
        <p className={styles.failed} role="alert">
          {t('tonight.whats.error')}
          <Button
            size="sm"
            icon="refresh"
            onClick={() => needed.forEach((state) => state.status === 'error' && state.reload())}
          >
            {t('common:actions.tryAgain')}
          </Button>
        </p>
      )}
    </div>
  )
}
