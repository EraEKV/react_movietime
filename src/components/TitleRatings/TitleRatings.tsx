import { useTranslation } from 'react-i18next'
import { useTitleRatings } from '../../hooks/useTitleRatings'
import { formatCompact } from '../../shared/lib/format'
import RatingBadge from '../../shared/ui/RatingBadge/RatingBadge'
import type { MediaType } from '../../types/media'
import styles from './TitleRatings.module.css'

interface TitleRatingsProps {
  mediaType: MediaType
  tmdbId: number
  imdbId: string | null | undefined
  /** TMDB's own rating: shown only when there is none from IMDb. */
  tmdbRating: number
  tmdbVotes: number
}

/**
 * What other sites think of the title: IMDb first, then Rotten Tomatoes and Metacritic when
 * known. Letterboxd gives its ratings to nobody for free, so a film only gets a link there.
 */
export default function TitleRatings({
  mediaType,
  tmdbId,
  imdbId,
  tmdbRating,
  tmdbVotes,
}: TitleRatingsProps) {
  const { t } = useTranslation()
  const { status, data } = useTitleRatings(imdbId)

  // No TMDB number while IMDb is on its way: it would change under the reader's eyes.
  if (status === 'loading') return <div className={styles.row} aria-busy="true" />

  const main = data?.imdb
    ? { name: 'IMDb', value: data.imdb, votes: data.imdbVotes ?? 0 }
    : { name: 'TMDB', value: tmdbRating, votes: tmdbVotes }
  const others = [
    { name: 'Rotten Tomatoes', value: data?.rottenTomatoes, unit: '%' },
    { name: 'Metacritic', value: data?.metacritic, unit: '' },
  ].filter((item) => item.value != null)

  return (
    <ul className={styles.row} aria-label={t('title.ratings')}>
      <li className={styles.item}>
        <RatingBadge value={main.value} size="lg" votes={main.votes} />
        <span className={styles.source}>
          {main.name === 'IMDb' ? (
            <a href={`https://www.imdb.com/title/${imdbId}/`} target="_blank" rel="noreferrer">
              IMDb
            </a>
          ) : (
            main.name
          )}
          <small>{main.votes > 0 ? formatCompact(main.votes) : t('title.noVotes')}</small>
        </span>
      </li>
      {others.map((item) => (
        <li key={item.name} className={styles.item}>
          <strong className={styles.value}>
            {item.value}
            {item.unit}
          </strong>
          <span className={styles.source}>{item.name}</span>
        </li>
      ))}
      {mediaType === 'movie' && (
        <li className={styles.item}>
          <span className={styles.source}>
            <a href={`https://letterboxd.com/tmdb/${tmdbId}`} target="_blank" rel="noreferrer">
              Letterboxd ↗
            </a>
          </span>
        </li>
      )}
    </ul>
  )
}
