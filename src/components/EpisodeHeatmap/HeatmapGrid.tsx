import { useTranslation } from 'react-i18next'
import type { Episode, Season } from '../../hooks/useEpisodeRatings'
import i18n from '../../shared/i18n'
import { episodeCode, formatRating } from '../../shared/lib/format'
import { ratingStep, ratingWord } from '../../shared/lib/rating'
import type { HeatmapLayout } from '../../storage/heatmapStorage'
import styles from './EpisodeHeatmap.module.css'

function average(episodes: Episode[]): number | null {
  const ratings = episodes.map((e) => e.rating).filter((r): r is number => r !== null)
  if (ratings.length === 0) return null
  return ratings.reduce((sum, r) => sum + r, 0) / ratings.length
}

function cellLabel(episode: Episode, mark: string): string {
  const rating =
    episode.rating === null
      ? i18n.t('catalog:heatmap.notRated')
      : i18n.t('catalog:heatmap.ratedLabel', {
          value: formatRating(episode.rating),
          word: ratingWord(ratingStep(episode.rating)),
        })
  return `${episodeCode(episode.season, episode.number)}, ${episode.name}, ${rating}${mark}`
}

interface HeatmapGridProps {
  seasons: Season[]
  selectedId: number | null
  bestId: number | null
  worstId: number | null
  onSelect: (id: number) => void
  layout?: HeatmapLayout
}

/**
 * Seasons are columns and episode numbers rows, or the other way round. Seasons have different
 * lengths, so shorter ones end with empty cells. As rows, the average comes right after the
 * season: at the end of a long row it would be out of sight.
 * The number is printed in every cell: colour is never the only signal.
 */
export default function HeatmapGrid({ layout = 'columns', seasons, ...cell }: HeatmapGridProps) {
  const { t } = useTranslation('catalog')
  const maxEpisodes = Math.max(...seasons.map((s) => s.episodes.length))
  // An index *is* the identity here: 0 is always "episode 1".
  const numbers = Array.from({ length: maxEpisodes }, (_, i) => i)
  const corner = (
    <th scope="col" className={styles.corner}>
      <span className="sr-only">{t(layout === 'rows' ? 'heatmap.season' : 'heatmap.episode')}</span>
    </th>
  )

  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        <caption className="sr-only">{t('heatmap.caption')}</caption>
        {layout === 'rows' ? (
          <>
            <thead>
              <tr>
                {corner}
                <th scope="col">{t('heatmap.avg')}</th>
                {numbers.map((i) => (
                  <th key={i} scope="col">
                    E{i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {seasons.map((season) => (
                <tr key={season.number}>
                  <th scope="row" className={styles.rowHead} title={season.name}>
                    S{season.number}
                  </th>
                  <AverageCell season={season} />
                  {numbers.map((i) => (
                    <EpisodeCell key={i} episode={season.episodes[i]} {...cell} />
                  ))}
                </tr>
              ))}
            </tbody>
          </>
        ) : (
          <>
            <thead>
              <tr>
                {corner}
                {seasons.map((season) => (
                  <th key={season.number} scope="col" title={season.name}>
                    S{season.number}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {numbers.map((i) => (
                <tr key={i}>
                  <th scope="row" className={styles.rowHead}>
                    E{i + 1}
                  </th>
                  {seasons.map((season) => (
                    <EpisodeCell key={season.number} episode={season.episodes[i]} {...cell} />
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot className={styles.averages}>
              <tr>
                <th scope="row" className={styles.rowHead}>
                  {t('heatmap.avg')}
                </th>
                {seasons.map((season) => (
                  <AverageCell key={season.number} season={season} />
                ))}
              </tr>
            </tfoot>
          </>
        )}
      </table>
    </div>
  )
}

function AverageCell({ season }: { season: Season }) {
  const value = average(season.episodes)
  return <td className={styles.avg}>{value === null ? '—' : formatRating(value)}</td>
}

interface EpisodeCellProps extends Pick<
  HeatmapGridProps,
  'selectedId' | 'bestId' | 'worstId' | 'onSelect'
> {
  episode: Episode | undefined
}

function EpisodeCell({ episode, selectedId, bestId, worstId, onSelect }: EpisodeCellProps) {
  const { t } = useTranslation('catalog')
  if (!episode) return <td />

  const mark = episode.id === bestId ? '★' : episode.id === worstId ? '▼' : undefined
  const markLabel = mark === '★' ? t('heatmap.bestMark') : mark ? t('heatmap.lowestMark') : ''
  return (
    <td>
      <button
        type="button"
        className={styles.cell}
        data-step={ratingStep(episode.rating)}
        data-mark={mark}
        aria-pressed={episode.id === selectedId}
        aria-label={cellLabel(episode, markLabel)}
        title={`${episodeCode(episode.season, episode.number)} · ${episode.name}`}
        onClick={() => onSelect(episode.id)}
      >
        {episode.rating === null ? '—' : formatRating(episode.rating)}
      </button>
    </td>
  )
}
