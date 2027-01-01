import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { MoodItem } from '../../../api/_lib/mood'
import { useLibrary, useLibraryEntry } from '../../hooks/useLibrary'
import { imageUrl } from '../../shared/api/tmdb'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { formatRuntime } from '../../shared/lib/format'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import RatingBadge from '../../shared/ui/RatingBadge/RatingBadge'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import { summaryToListMedia } from '../../utils/lists'
import { mediaHref, mediaKey } from '../../utils/media'
import styles from './Mood.module.css'

/** One suggestion: why it fits is the main text after the title. */
export default function MoodCard({ item, onRefuse }: { item: MoodItem; onRefuse: () => void }) {
  const { t } = useTranslation(['mood', 'library'])
  const { status, add } = useLibrary()
  const saved = useLibraryEntry(mediaKey(item.mediaType, item.id)) !== undefined
  const poster = useImageFailed(imageUrl(item.posterPath, 'w185'))
  const meta = [
    item.date.slice(0, 4),
    t(item.mediaType === 'movie' ? 'library:movie' : 'library:series'),
    formatRuntime(item.minutes),
  ].filter(Boolean)

  function save() {
    const media = { ...summaryToListMedia(item), runtime: item.minutes, totalEpisodes: null }
    void add(media, 'plan')
  }

  return (
    <article className={styles.card}>
      <div className={styles.poster}>
        {poster.failed ? (
          <Icon name={item.mediaType === 'movie' ? 'film' : 'tv'} size={28} />
        ) : (
          <img
            src={imageUrl(item.posterPath, 'w185') ?? ''}
            alt=""
            loading="lazy"
            onError={poster.onError}
          />
        )}
      </div>
      <div className={styles.body}>
        <h3 className={styles.cardTitle}>
          <Link to={mediaHref(item.mediaType, item.id)} className={styles.cardLink}>
            {item.title}
          </Link>
        </h3>
        {item.why && <p className={styles.why}>{item.why}</p>}
        <p className={styles.meta}>
          <RatingBadge value={item.rating} />
          {meta.join(' · ')}
        </p>
        <div className={styles.actions}>
          <Button
            variant="ghost"
            icon={saved ? 'check' : 'bookmark'}
            disabled={saved || status !== 'ready'}
            onClick={save}
          >
            {t(saved ? 'saved' : 'save')}
          </Button>
          <Button variant="ghost" icon="x" onClick={onRefuse}>
            {t('notThis')}
          </Button>
        </div>
      </div>
    </article>
  )
}

/** The same boxes as a card, so nothing moves when the results come. */
export function MoodCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={styles.poster}>
        <Skeleton height="100%" />
      </div>
      <div className={styles.body}>
        <Skeleton width="70%" height={20} />
        <Skeleton height={16} />
        <Skeleton width="80%" height={16} />
        <Skeleton width="45%" height={14} />
      </div>
    </div>
  )
}
