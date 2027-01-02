import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useEpisodeRatings } from '../../hooks/useEpisodeRatings'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibraryEntry } from '../../hooks/useLibrary'
import { formatYearRange } from '../../shared/lib/format'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import Section from '../../shared/ui/Section/Section'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import type { EpisodeRef } from '../../types/player'
import type { SeriesDetails } from '../../types/tmdb'
import { seriesCredits } from '../../utils/credits'
import { startedPlace, startEpisode } from '../../utils/episodes'
import { languageName } from '../../utils/filters'
import { seriesToLibraryMedia } from '../../utils/library'
import { fromSeries, mediaKey, overviewOf, pickTrailer, tmdbStatusLabel } from '../../utils/media'
import { keyCrew } from '../../utils/person'
import CastList from '../CastList/CastList'
import EpisodeHeatmap from '../EpisodeHeatmap/EpisodeHeatmap'
import CrewList from '../CrewList/CrewList'
import FullCrew from '../FullCrew/FullCrew'
import MediaGrid from '../MediaGrid/MediaGrid'
import TitleRatings from '../TitleRatings/TitleRatings'
import Trailer from '../Trailer/Trailer'
import Episodes from './Episodes'
import { Box, Facts } from './Facts'
import Frames from './Frames'
import Progress from './Progress'
import TitlePage from './TitlePage'
import { pickFrames } from './pickFrames'
import { countryNames, factLine } from './words'

const SIMILAR_SHOWN = 10
const NO_GENRES = new Map<number, string>()

/** A series in the new design. */
export default function SeriesPage({ series, kp }: { series: SeriesDetails; kp: KinopoiskSearch }) {
  const { t } = useTranslation(['catalog', 'common', 'person'])
  const media = seriesToLibraryMedia(series)
  const entry = useLibraryEntry(mediaKey('tv', series.id))
  // Specials (season 0) aren't part of the story, so they are neither rated nor counted.
  const numbers = series.seasons
    .filter((season) => season.season_number > 0 && season.episode_count > 0)
    .map((season) => season.season_number)
  const episodes = useEpisodeRatings(series.id, numbers)
  const seasons = episodes.seasons ?? []
  const [start, setStart] = useState<{ id: number; episode: EpisodeRef } | null>(null)

  const next = startEpisode(seasons, entry)
  const place = startedPlace(seasons, entry)
  const minute =
    place && next && place.season === next.season && place.episode === next.number
      ? place.minute
      : 0
  const begun = Boolean(entry?.progress || entry?.place) && entry?.status !== 'completed'
  const nextName = next && t('page.place', { season: next.season, episode: next.number })

  function pick(episode: EpisodeRef) {
    setStart((before) => ({ id: (before?.id ?? 0) + 1, episode }))
    if (kp.step !== 'found') void kp.watch()
  }

  const credits = seriesCredits(series)
  const people = keyCrew([
    ...series.created_by.map((creator) => ({ ...creator, job: 'Creator' })),
    ...credits.crew,
  ])
  const trailer = pickTrailer(series.videos.results)
  const similar = series.recommendations.results.slice(0, SIMILAR_SHOWN).map(fromSeries)
  const creators = series.created_by.map((person) => person.name).join(', ')
  const years = formatYearRange(series.first_air_date, series.last_air_date, series.in_production)
  const seasonCount =
    series.number_of_seasons > 0 && t('common:count.seasons', { count: series.number_of_seasons })
  const episodeCount =
    series.number_of_episodes > 0 &&
    t('common:count.episodes', { count: series.number_of_episodes })

  const frames = pickFrames(series.images, series.backdrop_path)

  const parts = [
    numbers.length > 0 && {
      id: 'episodes',
      label: t('pick.episodes'),
      content: (
        <Section title={t('pick.episodes')}>
          {episodes.status === 'error' ? (
            <ErrorState
              headingLevel="h3"
              title={t('heatmap.error')}
              body={episodes.error.message}
              onRetry={episodes.reload}
            />
          ) : seasons.length > 0 ? (
            <Episodes seasons={seasons} entry={entry} next={next} minute={minute} onPick={pick} />
          ) : (
            <Skeleton height={280} radius="lg" />
          )}
        </Section>
      ),
    },
    numbers.length > 0 && {
      id: 'scores',
      label: t('details.episodeRatings'),
      content: (
        <Section title={t('details.episodeRatings')}>
          <EpisodeHeatmap seriesId={series.id} seasonNumbers={numbers} />
        </Section>
      ),
    },
    trailer && {
      id: 'trailer',
      label: t('details.trailer'),
      content: (
        <Section title={t('details.trailer')}>
          <Trailer video={trailer} title={series.name} />
        </Section>
      ),
    },
    frames.length > 0 && {
      id: 'frames',
      label: t('page.frames'),
      content: (
        <Section title={t('page.frames')}>
          <Frames images={frames} title={series.name} />
        </Section>
      ),
    },
    credits.cast.length > 0 && {
      id: 'cast',
      label: t('page.cast'),
      wide: true,
      content: (
        <Section title={t('details.cast')}>
          <CastList cast={credits.cast} />
        </Section>
      ),
    },
    people.length > 0 && {
      id: 'crew',
      label: t('person:crewLabel'),
      wide: true,
      content: (
        <Section title={t('person:crewLabel')}>
          <CrewList crew={people} />
          <FullCrew crew={credits.crew} />
        </Section>
      ),
    },
    similar.length > 0 && {
      id: 'similar',
      label: t('page.similar'),
      wide: true,
      content: (
        <Section title={t('page.similar')}>
          <MediaGrid
            items={similar}
            genresById={NO_GENRES}
            label={t('details.recommendations')}
            layout="row"
          />
        </Section>
      ),
    },
  ].filter((part) => !!part)

  return (
    <TitlePage
      media={media}
      kp={kp}
      backdropPath={series.backdrop_path}
      genres={series.genres}
      genreTo={(id) => `/series?genre=${id}`}
      line={factLine(
        [
          series.original_name !== series.name && series.original_name,
          years,
          seasonCount,
          episodeCount,
        ],
        creators && t('page.by', { role: t('person:jobs.creator'), names: creators }),
      )}
      ratings={
        <TitleRatings
          mediaType="tv"
          tmdbId={series.id}
          imdbId={series.external_ids?.imdb_id}
          tmdbRating={series.vote_average}
          tmdbVotes={series.vote_count}
        />
      }
      tagline={series.tagline}
      overview={overviewOf(series)}
      watch={{
        title: t(begun ? 'page.continue' : 'details.watchAction'),
        note: nextName ?? t('page.opens'),
      }}
      series={{ sizes: series.seasons, over: !series.in_production }}
      start={start}
      onWatch={() => void kp.watch()}
      progress={
        begun &&
        nextName && (
          <Progress
            title={nextName}
            minute={minute}
            runtime={next.runtime}
            done={entry?.progress?.watchedEpisodes ?? 0}
            total={series.number_of_episodes}
            onWatch={() => pick({ season: next.season, episode: next.number })}
          />
        )
      }
      parts={parts}
      providers={series['watch/providers']}
      boxes={
        <>
          <Box title={t('page.short')}>
            <Facts
              facts={[
                { label: t('page.years'), value: years },
                { label: t('page.status'), value: tmdbStatusLabel(series.status) },
                {
                  label: t('pick.episodes'),
                  value: [episodeCount, seasonCount].filter(Boolean).join(', '),
                },
                {
                  label: t('details.network'),
                  value: series.networks.map((network) => network.name).join(', '),
                },
                {
                  label: t('details.country'),
                  value: countryNames(series.production_countries),
                },
                {
                  label: t('page.language'),
                  value: series.original_language && languageName(series.original_language),
                },
              ]}
            />
          </Box>
        </>
      }
    />
  )
}
