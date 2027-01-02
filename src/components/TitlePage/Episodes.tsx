import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Episode, Season } from '../../hooks/useEpisodeRatings'
import { useWatchSettings } from '../../hooks/useWatchSettings'
import { imageUrl } from '../../shared/api/tmdb'
import { cx } from '../../shared/lib/cx'
import { formatDate, formatRuntime } from '../../shared/lib/format'
import Icon from '../../shared/ui/Icon/Icon'
import RatingBadge from '../../shared/ui/RatingBadge/RatingBadge'
import SegmentedControl from '../../shared/ui/SegmentedControl/SegmentedControl'
import Switch from '../../shared/ui/Switch/Switch'
import {
  loadEpisodesLayout,
  saveEpisodesLayout,
  type EpisodesLayout,
} from '../../storage/episodesLayoutStorage'
import type { LibraryEntry } from '../../types/library'
import type { EpisodeRef } from '../../types/player'
import { hasAired, isWatched } from '../../utils/episodes'
import SeasonTabs from '../EpisodePicker/SeasonTabs'
import styles from './Episodes.module.css'

interface EpisodesProps {
  seasons: Season[]
  entry: LibraryEntry | undefined
  /** The episode to go on with, and the minute where it was left. */
  next: Episode | null
  minute: number
  onPick: (ref: EpisodeRef) => void
}

/** The episodes of a season with their stills. Opens on the one to go on with. */
export default function Episodes({ seasons, entry, next, minute, onPick }: EpisodesProps) {
  const { t } = useTranslation('catalog')
  const settings = useWatchSettings()
  const [picked, setPicked] = useState<number | null>(null)
  const [layout, setLayout] = useState(loadEpisodesLayout)
  // For this visit only: the usual choice is in the settings.
  const [open, setOpen] = useState(!settings.hideSpoilers)
  const row = useRef<HTMLUListElement>(null)
  const number = picked ?? next?.season ?? seasons[0]?.number ?? 1
  const season = seasons.find((item) => item.number === number)
  const at = season?.episodes.findIndex((episode) => episode.id === next?.id) ?? -1

  // Before paint and by hand: scrollIntoView would move the page too.
  useLayoutEffect(() => {
    const list = row.current
    const item = list?.children[Math.max(0, at)]
    if (!list || !(item instanceof HTMLElement)) return
    list.scrollLeft = item.offsetLeft - (list.clientWidth - item.clientWidth) / 2
  }, [at, number, layout])

  return (
    <div className={styles.episodes}>
      <div className={styles.controls}>
        <div className={styles.seasons}>
          <SeasonTabs
            seasons={seasons.map((item) => item.number)}
            value={number}
            onChange={setPicked}
          />
        </div>
        <SegmentedControl<EpisodesLayout>
          label={t('page.layout')}
          value={layout}
          onChange={(value) => {
            setLayout(value)
            saveEpisodesLayout(value)
          }}
          options={[
            { value: 'row', label: t('page.row'), icon: 'columns' },
            { value: 'grid', label: t('page.grid'), icon: 'grid' },
          ]}
        />
        <Switch label={t('page.spoilers')} checked={open} onChange={setOpen} />
      </div>
      <ul
        ref={row}
        className={cx(styles.list, layout === 'grid' && styles.grid)}
        aria-label={t('pick.season', { number })}
      >
        {season?.episodes.map((episode) => {
          const ref = { season: episode.season, episode: episode.number }
          const watched =
            entry?.status === 'completed' || isWatched(seasons, entry?.progress ?? null, ref)
          const current = episode.id === next?.id && entry?.status !== 'completed'
          return (
            <li key={episode.id}>
              <EpisodeTile
                episode={episode}
                watched={watched}
                current={current}
                minute={current ? minute : 0}
                hidden={!open && !watched}
                onPick={() => onPick(ref)}
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

interface EpisodeTileProps {
  episode: Episode
  watched: boolean
  current: boolean
  minute: number
  /** A spoiler: neither the name nor a clear picture, also for a screen reader. */
  hidden: boolean
  onPick: () => void
}

function EpisodeTile({ episode, watched, current, minute, hidden, onPick }: EpisodeTileProps) {
  const { t } = useTranslation('catalog')
  const out = hasAired(episode)
  const still = out ? imageUrl(episode.still, 'w300') : null
  const date = formatDate(episode.airDate)
  const length = formatRuntime(episode.runtime)
  const state = !out
    ? date
      ? t('pick.comesOut', { date })
      : t('pick.notOut')
    : minute > 0
      ? t('page.stoppedAt', { time: formatRuntime(minute) })
      : [t(watched ? 'page.seen' : 'page.unseen'), length].filter(Boolean).join(', ')
  // The one that was begun is known already: its picture tells nothing new.
  const covered = hidden && !current
  const done = episode.runtime ? Math.min(100, (minute / episode.runtime) * 100) : 0

  return (
    <button
      type="button"
      className={cx(styles.tile, current && styles.current, watched && styles.watched)}
      disabled={!out}
      onClick={onPick}
    >
      <span className={cx(styles.still, covered && styles.covered)}>
        {still ? (
          <img src={still} alt="" loading="lazy" width={300} height={169} />
        ) : (
          <span className={styles.empty}>{episode.number}</span>
        )}
        {episode.rating !== null && (
          <span className={styles.rating}>
            <RatingBadge value={episode.rating} />
          </span>
        )}
        {current ? (
          <span className={styles.play}>
            <Icon name="play" size={22} />
          </span>
        ) : watched ? (
          <span className={styles.check}>
            <Icon name="check" size={16} />
          </span>
        ) : (
          covered &&
          still && (
            <span className={styles.note}>
              <Icon name="eye-off" size={18} />
              {t('page.stillHidden')}
            </span>
          )
        )}
        {done > 0 && (
          <span className={styles.progress}>
            <i style={{ width: `${done}%` }} />
          </span>
        )}
      </span>
      <b>
        {episode.number}.{' '}
        {covered && out
          ? t('page.nameHidden')
          : episode.name || t('pick.episode', { number: episode.number })}
      </b>
      <span className={styles.state}>{state}</span>
    </button>
  )
}
