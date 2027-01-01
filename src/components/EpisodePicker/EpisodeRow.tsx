import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { Episode } from '../../hooks/useEpisodeRatings'
import { cx } from '../../shared/lib/cx'
import type { EpisodeRef } from '../../types/player'
import EpisodeCard from './EpisodeCard'
import styles from './EpisodeRow.module.css'

export interface EpisodeMarks {
  isWatched: (ref: EpisodeRef) => boolean
  /** The next one to watch. */
  next?: EpisodeRef | null
  /** The one playing. */
  now?: EpisodeRef | null
}

interface EpisodeRowProps {
  episodes: Episode[]
  selected: EpisodeRef | null
  marks: EpisodeMarks
  hideSpoilers: boolean
  onPick: (ref: EpisodeRef) => void
  /** Beside the video on a wide screen the episodes go down instead. */
  beside?: boolean
}

const isSame = (episode: Episode, ref: EpisodeRef | null | undefined) =>
  episode.season === ref?.season && episode.number === ref.episode

/** The episodes of one season in one row, scrolled to the chosen one. */
export default function EpisodeRow({
  episodes,
  selected,
  marks,
  hideSpoilers,
  onPick,
  beside = false,
}: EpisodeRowProps) {
  const { t } = useTranslation('catalog', { keyPrefix: 'pick' })
  const row = useRef<HTMLUListElement>(null)
  const index = episodes.findIndex((episode) => isSame(episode, selected))

  // By hand: scrollIntoView would move the page as well. Before paint, so nothing is seen moving.
  useLayoutEffect(() => {
    const list = row.current
    const item = list?.children[Math.max(0, index)]
    if (!list || !(item instanceof HTMLElement)) return
    list.scrollLeft = item.offsetLeft - (list.clientWidth - item.clientWidth) / 2
    list.scrollTop = item.offsetTop - (list.clientHeight - item.clientHeight) / 2
  }, [index, episodes])

  return (
    <ul ref={row} className={cx(styles.row, beside && styles.beside)} aria-label={t('episodes')}>
      {episodes.map((episode) => {
        const ref = { season: episode.season, episode: episode.number }
        return (
          <li key={episode.id}>
            <EpisodeCard
              episode={episode}
              watched={marks.isWatched(ref)}
              mark={
                isSame(episode, marks.now) ? 'now' : isSame(episode, marks.next) ? 'next' : null
              }
              selected={isSame(episode, selected)}
              hideSpoilers={hideSpoilers}
              onPick={() => onPick(ref)}
            />
          </li>
        )
      })}
    </ul>
  )
}
