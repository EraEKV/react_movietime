import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../hooks/useAuth'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibraryEntry } from '../../hooks/useLibrary'
import { imageUrl } from '../../shared/api/tmdb'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { formatNumber } from '../../shared/lib/format'
import BackButton from '../../shared/ui/BackButton/BackButton'
import Button from '../../shared/ui/Button/Button'
import Chip from '../../shared/ui/Chip/Chip'
import Icon from '../../shared/ui/Icon/Icon'
import type { LibraryMedia } from '../../types/library'
import type { Genre } from '../../types/tmdb'
import { libraryToListMedia } from '../../utils/lists'
import { mediaKey } from '../../utils/media'
import AddToListButton from '../AddToList/AddToListButton'
import Cover from '../Cover/Cover'
import WatchOnTvButton from '../Tv/WatchOnTvButton'
import YourScore from '../YourScore/YourScore'
import RecommendButton from './RecommendButton'
import SaveAction from './SaveAction'
import ShareButton from './ShareButton'
import styles from './TitlePage.module.css'

interface TitleCoverProps {
  media: LibraryMedia
  kp: KinopoiskSearch
  backdropPath: string | null
  genres: Genre[]
  /** Where a genre leads: the catalogue filtered by it. */
  genreTo: (genreId: number) => string
  /** One line under the name: the original title, years, length, who made it. */
  line: string
  ratings: ReactNode
  overview: string
  /** The big buttons that open the player. */
  watch: ReactNode
}

/** The top of a title page: what it is and everything that can be done with it. */
export default function TitleCover(props: TitleCoverProps) {
  const { media, kp, backdropPath, genres, genreTo, line, ratings, overview, watch } = props
  const { t } = useTranslation(['catalog', 'common'])
  const { user } = useAuth()
  const entry = useLibraryEntry(mediaKey(media.mediaType, media.tmdbId))
  const [rating, setRating] = useState(false)
  const poster = imageUrl(media.posterPath, 'w500')
  const image = useImageFailed(poster)

  return (
    <Cover backdropPath={backdropPath} tall className={styles.cover}>
      <BackButton />
      <div className={styles.top}>
        <div className={styles.poster}>
          {image.failed ? (
            <Icon name={media.mediaType === 'movie' ? 'film' : 'tv'} size={32} />
          ) : (
            <img
              src={poster ?? ''}
              alt={t('common:title.poster', { title: media.title })}
              onError={image.onError}
            />
          )}
        </div>
        <div className={styles.name}>
          {genres.length > 0 && (
            <ul className={styles.genres} aria-label={t('common:title.genres')}>
              {genres.map((genre) => (
                <li key={genre.id}>
                  <Chip to={genreTo(genre.id)} tone="onImage">
                    {genre.name}
                  </Chip>
                </li>
              ))}
            </ul>
          )}
          <h1>{media.title}</h1>
          <p>{line}</p>
        </div>
        <div className={styles.about}>
          {ratings}
          <p className={styles.overview}>{overview || t('common:title.noOverview')}</p>
          <div className={styles.actions}>
            {watch}
            <SaveAction media={media} />
          </div>
          <div className={styles.quiet}>
            <Button
              variant="ghost"
              icon="star"
              aria-expanded={rating}
              onClick={() => setRating(!rating)}
            >
              {entry?.score
                ? t('page.yourScore', { score: formatNumber(entry.score) })
                : t('page.rate')}
            </Button>
            {user && <RecommendButton media={media} />}
            <AddToListButton
              media={libraryToListMedia(media)}
              variant="ghost"
              icon="shelf"
              label={t('page.shelf')}
            />
            <ShareButton title={media.title} />
            <WatchOnTvButton kp={kp} media={media} variant="ghost" disabled={kp.step === 'found'} />
          </div>
          {rating && <YourScore media={media} />}
        </div>
      </div>
    </Cover>
  )
}
