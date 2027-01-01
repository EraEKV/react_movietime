import { useTranslation } from 'react-i18next'
import type { Episode } from '../../hooks/useEpisodeRatings'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import { episodeCode, formatDate, formatRuntime } from '../../shared/lib/format'
import Icon from '../../shared/ui/Icon/Icon'
import { hasAired } from '../../utils/episodes'
import styles from './EpisodeCard.module.css'

interface EpisodeCardProps {
  episode: Episode
  watched: boolean
  /** The one to watch next, or the one on the screen now. */
  mark?: 'next' | 'now' | null
  selected: boolean
  /** Blurs the picture and hides the title of an unwatched episode. */
  hideSpoilers: boolean
  onPick: () => void
}

/** One episode: still, number, title and length. A spoiler is not even in the page. */
export default function EpisodeCard({
  episode,
  watched,
  mark = null,
  selected,
  hideSpoilers,
  onPick,
}: EpisodeCardProps) {
  const { t } = useTranslation('catalog', { keyPrefix: 'pick' })
  const out = hasAired(episode)
  const hidden = hideSpoilers && !watched
  const still = out ? imageUrl(episode.still, 'w300') : null
  const date = formatDate(episode.airDate)
  const fallback = t('episode', { number: episode.number })

  return (
    <button
      type="button"
      className={cx(styles.card, watched && styles.watched)}
      aria-pressed={selected}
      disabled={!out}
      onClick={onPick}
    >
      <span className={cx(styles.still, hidden && styles.hidden)}>
        {still ? (
          <img src={still} alt="" loading="lazy" width={300} height={169} />
        ) : (
          <span className={styles.empty}>E{episode.number}</span>
        )}
        {mark ? (
          <span className={cx(styles.badge, mark === 'now' ? styles.now : styles.next)}>
            {mark === 'now' && <Icon name="play" size={14} />}
            {t(mark === 'now' ? 'badgeNow' : 'badgeNext')}
          </span>
        ) : (
          watched && (
            <span className={cx(styles.badge, styles.done)}>
              <Icon name="check" size={14} />
              {t('badgeWatched')}
            </span>
          )
        )}
      </span>
      <span className={styles.text}>
        <span className={styles.code}>{episodeCode(episode.season, episode.number)}</span>
        <span className={styles.name}>{hidden ? fallback : episode.name || fallback}</span>
        <span className={styles.meta}>
          {out
            ? (formatRuntime(episode.runtime) ?? date)
            : date
              ? t('comesOut', { date })
              : t('notOut')}
        </span>
      </span>
    </button>
  )
}
