import { useTranslation } from 'react-i18next'
import { imageUrl } from '../../shared/api/tmdb'
import { useState } from 'react'
import { loadHomeShape } from '../../storage/homeShapeStorage'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import { useLibrary } from '../../hooks/useLibrary'
import { episodeCode, formatRuntime } from '../../shared/lib/format'
import { progressRatio } from '../../utils/library'
import { mediaHref } from '../../utils/media'
import PosterCard from '../PosterCard/PosterCard'
import PosterRow, { PosterRowSkeleton } from '../PosterRow/PosterRow'
import Section from '../../shared/ui/Section/Section'
import SectionLink from '../../shared/ui/SectionHeader/SectionLink'

/** More don't fit on any screen. */
const MAX_PLACEHOLDERS = 8

/**
 * Titles marked "Watching" in the library. Nothing to continue → the section is skipped.
 * While the library loads, a placeholder keeps the room if there was something last time.
 */
export default function ContinueWatching() {
  const { t } = useTranslation('home')
  const newDesign = useNewDesign()
  const { entries, status } = useLibrary()
  const [expected] = useState(() => loadHomeShape().watching ?? MAX_PLACEHOLDERS)
  const watching = entries.filter((e) => e.status === 'watching')
  const loading = status === 'loading'
  if (loading ? expected === 0 : watching.length === 0) return null

  return (
    <Section
      title={t('continue.title')}
      aside={<SectionLink to="/library">{t('continue.library')}</SectionLink>}
    >
      {loading ? (
        <PosterRowSkeleton count={Math.min(expected, MAX_PLACEHOLDERS)} />
      ) : (
        <PosterRow label={t('continue.title')}>
          {watching.map((entry) => {
            const progress = progressRatio(entry)
            return (
              <li key={entry.key}>
                <PosterCard
                  title={entry.title}
                  href={mediaHref(entry.mediaType, entry.tmdbId)}
                  posterUrl={imageUrl(entry.posterPath, 'w342')}
                  year={entry.year}
                  meta={
                    entry.place
                      ? [
                          episodeCode(entry.place.season, entry.place.episode),
                          formatRuntime(entry.place.minute),
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : entry.progress
                        ? [
                            episodeCode(entry.progress.season, entry.progress.episode),
                            progress !== null && `${Math.round(progress * 100)}%`,
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : newDesign
                          ? undefined
                          : t(entry.mediaType === 'movie' ? 'media.movie' : 'media.series')
                  }
                  rating={entry.tmdbRating}
                  progress={progress ?? undefined}
                  placeholderIcon={entry.mediaType === 'movie' ? 'film' : 'tv'}
                />
              </li>
            )
          })}
        </PosterRow>
      )}
    </Section>
  )
}
