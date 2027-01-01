import { useTranslation } from 'react-i18next'
import { useTitleRatings } from '../../hooks/useTitleRatings'
import { formatCompact } from '../../shared/lib/format'
import RatingBadge from '../../shared/ui/RatingBadge/RatingBadge'
import type { MediaType } from '../../types/media'
import ImdbLogo from './ImdbLogo'
import Metascore from './Metascore'
import { metascoreWord } from './metascoreScale'
import TomatoIcon from './TomatoIcon'
import styles from './TitleRatings.module.css'

/** Rotten Tomatoes calls a title fresh from 60% of good reviews. */
const FRESH_FROM = 60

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
 * known, each drawn the way its own site does. Letterboxd gives its ratings to nobody for free, so a film only gets a link there.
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
  const { rottenTomatoes, metacritic } = data ?? {}

  return (
    <ul className={styles.row} aria-label={t('title.ratings')}>
      <li className={styles.item}>
        <RatingBadge value={main.value} size="lg" votes={main.votes} />
        <span className={styles.source}>
          {main.name === 'IMDb' ? (
            <a
              href={`https://www.imdb.com/title/${imdbId}/`}
              target="_blank"
              rel="noreferrer"
              aria-label="IMDb"
            >
              <ImdbLogo />
            </a>
          ) : (
            main.name
          )}
          <small>{main.votes > 0 ? formatCompact(main.votes) : t('title.noVotes')}</small>
        </span>
      </li>
      {rottenTomatoes != null && (
        <li className={styles.item}>
          <TomatoIcon fresh={rottenTomatoes >= FRESH_FROM} />
          <strong className={styles.percent}>{rottenTomatoes}%</strong>
          <span className={styles.source}>
            Rotten Tomatoes
            <small>
              {t(rottenTomatoes >= FRESH_FROM ? 'tomatometer.fresh' : 'tomatometer.rotten')}
            </small>
          </span>
        </li>
      )}
      {metacritic != null && (
        <li className={styles.item}>
          <Metascore value={metacritic} />
          <span className={styles.source}>
            Metacritic
            <small aria-hidden="true">{metascoreWord(metacritic)}</small>
          </span>
        </li>
      )}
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
