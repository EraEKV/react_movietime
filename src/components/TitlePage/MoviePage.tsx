import { useTranslation } from 'react-i18next'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLibraryEntry } from '../../hooks/useLibrary'
import { useMinute } from '../../shared/hooks/useMinute'
import { formatDate, formatMoney, formatRuntime, getYear } from '../../shared/lib/format'
import Section from '../../shared/ui/Section/Section'
import { endpoints } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import type { CollectionDetails, MovieDetails } from '../../types/tmdb'
import { directorsOf } from '../../utils/credits'
import { endsAt } from '../../utils/deck'
import { languageName } from '../../utils/filters'
import { movieToLibraryMedia } from '../../utils/library'
import { fromMovie, mediaKey, overviewOf, pickTrailer, tmdbStatusLabel } from '../../utils/media'
import { keyCrew } from '../../utils/person'
import CastList from '../CastList/CastList'
import CollectionBlock from '../CollectionDetails/CollectionBlock'
import MediaGrid from '../MediaGrid/MediaGrid'
import TitleRatings from '../TitleRatings/TitleRatings'
import Trailer from '../Trailer/Trailer'
import { Box, Crew, Facts } from './Facts'
import MoreFrom from './MoreFrom'
import Progress from './Progress'
import TitlePage from './TitlePage'
import styles from './TitlePage.module.css'
import { countryNames, factLine } from './words'

/** Two rows beside the boxes. */
const SIMILAR_SHOWN = 8
const NO_GENRES = new Map<number, string>()

export default function MoviePage({ movie, kp }: { movie: MovieDetails; kp: KinopoiskSearch }) {
  const { t } = useTranslation(['catalog', 'person'])
  const now = useMinute()
  const media = movieToLibraryMedia(movie)
  const entry = useLibraryEntry(mediaKey('movie', movie.id))
  const minute = entry?.stoppedAt ?? 0
  const stopped = formatRuntime(minute)
  const until = movie.runtime ? endsAt(now, movie.runtime - minute) : null
  const { cast, crew } = movie.credits
  const people = keyCrew(crew)
  const trailer = pickTrailer(movie.videos.results)
  // The same request as in CollectionBlock, answered from the cache: what stands in its row isn't
  // repeated in the next one.
  const collection = useFetch<CollectionDetails>(
    movie.belongs_to_collection ? endpoints.collection(movie.belongs_to_collection.id) : null,
  )
  const shown = new Set([movie.id, ...(collection.data?.parts.map((film) => film.id) ?? [])])
  const similar = movie.recommendations.results
    .filter((film) => !shown.has(film.id))
    .slice(0, SIMILAR_SHOWN)
    .map(fromMovie)
  const directors = directorsOf(crew)
  const director = crew.find((member) => member.job === 'Director')

  const parts = [
    trailer && {
      id: 'trailer',
      label: t('details.trailer'),
      content: (
        <Section title={t('details.trailer')}>
          <Trailer video={trailer} title={movie.title} />
        </Section>
      ),
    },
    cast.length > 0 && {
      id: 'cast',
      label: t('page.cast'),
      content: (
        <Section title={t('details.cast')}>
          <CastList cast={cast} />
        </Section>
      ),
    },
    (similar.length > 0 || movie.belongs_to_collection || director) && {
      id: 'similar',
      label: t('page.similar'),
      content: (
        <>
          {movie.belongs_to_collection && (
            <CollectionBlock collection={movie.belongs_to_collection} currentId={movie.id} />
          )}
          {director && <MoreFrom director={director} skip={shown} />}
          {similar.length > 0 && (
            <Section title={t('page.similar')}>
              <div className={styles.similar}>
                <MediaGrid
                  items={similar}
                  genresById={NO_GENRES}
                  label={t('details.recommendations')}
                />
              </div>
            </Section>
          )}
        </>
      ),
    },
  ].filter((part) => !!part)

  return (
    <TitlePage
      media={media}
      kp={kp}
      backdropPath={movie.backdrop_path}
      genres={movie.genres}
      genreTo={(id) => `/movies?genre=${id}`}
      line={factLine(
        [
          movie.original_title !== movie.title && movie.original_title,
          getYear(movie.release_date),
          formatRuntime(movie.runtime),
          // "Released" is the usual case; only the others are worth a word.
          movie.status !== 'Released' && tmdbStatusLabel(movie.status),
        ],
        directors && t('page.by', { role: t('details.director'), names: directors }),
      )}
      ratings={
        <TitleRatings
          mediaType="movie"
          tmdbId={movie.id}
          imdbId={movie.imdb_id}
          tmdbRating={movie.vote_average}
          tmdbVotes={movie.vote_count}
        />
      }
      overview={overviewOf(movie)}
      watch={{
        title: t(minute > 0 ? 'page.continue' : 'details.watchAction'),
        note: until ? t('page.ends', { time: until }) : t('page.opens'),
      }}
      onWatch={() => void kp.watch()}
      progress={
        stopped && (
          <Progress
            title={t('page.stoppedFilm', { time: stopped })}
            minute={minute}
            runtime={movie.runtime}
            done={null}
            total={null}
            onWatch={() => void kp.watch()}
          />
        )
      }
      parts={parts}
      providers={movie['watch/providers']}
      boxes={
        <>
          <Box title={t('page.short')}>
            <Facts
              facts={[
                { label: t('details.releaseDate'), value: formatDate(movie.release_date) },
                { label: t('details.runtime'), value: formatRuntime(movie.runtime) },
                {
                  label: t('details.country'),
                  value: countryNames(movie.production_countries),
                },
                {
                  label: t('page.language'),
                  value: movie.original_language && languageName(movie.original_language),
                },
                { label: t('details.budget'), value: formatMoney(movie.budget) },
                { label: t('details.revenue'), value: formatMoney(movie.revenue) },
              ]}
            />
          </Box>
          {people.length > 0 && (
            <Box title={t('person:crewLabel')}>
              <Crew people={people} everyone={crew} />
            </Box>
          )}
        </>
      }
    />
  )
}
