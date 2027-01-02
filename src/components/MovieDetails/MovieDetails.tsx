import { useTranslation } from 'react-i18next'
import { useKinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useWatchOnArrival } from '../../hooks/useWatchOnArrival'
import { ApiError, endpoints } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import { directorsOf } from '../../utils/credits'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import { keyCrew } from '../../utils/person'
import { useGenres } from '../../hooks/useGenres'
import type { MovieDetails as MovieDetailsData } from '../../types/tmdb'
import { formatDate, formatMoney, formatRuntime, getYear } from '../../shared/lib/format'
import { movieToLibraryMedia } from '../../utils/library'
import { libraryToListMedia } from '../../utils/lists'
import { useTmdbLanguage } from '../../shared/hooks/useTmdbLanguage'
import { languageName } from '../../utils/filters'
import { fromMovie, overviewOf, pickTrailer, tmdbStatusLabel } from '../../utils/media'
import AddToListButton from '../AddToList/AddToListButton'
import BackButton from '../../shared/ui/BackButton/BackButton'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import CastList from '../CastList/CastList'
import CollectionBlock from '../CollectionDetails/CollectionBlock'
import CrewList from '../CrewList/CrewList'
import FullCrew from '../FullCrew/FullCrew'
import DetailsSkeleton from '../DetailsSkeleton/DetailsSkeleton'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import FactTiles from '../../shared/ui/FactTiles/FactTiles'
import LibraryButton from '../LibraryButton/LibraryButton'
import PlanMovieButton from '../Planner/PlanMovieButton'
import MediaGrid from '../MediaGrid/MediaGrid'
import Section from '../../shared/ui/Section/Section'
import MoviePage from '../TitlePage/MoviePage'
import TitleHero from '../TitleHero/TitleHero'
import TitleRatings from '../TitleRatings/TitleRatings'
import Trailer from '../Trailer/Trailer'
import Button from '../../shared/ui/Button/Button'
import WatchOnTvButton from '../Tv/WatchOnTvButton'
import WatchPanel from '../WatchPanel/WatchPanel'
import YourScore from '../YourScore/YourScore'
import WhereToWatch from '../WhereToWatch/WhereToWatch'

const MAX_RECOMMENDATIONS = 10

export default function MovieDetails({ movieId }: { movieId: string }) {
  const { t } = useTranslation('catalog')
  const { t: tPerson } = useTranslation('person')
  // One request: details + credits + videos + recommendations via append_to_response.
  const {
    status,
    data: movie,
    error,
    reload,
  } = useFetch<MovieDetailsData>(endpoints.movieDetails(movieId, useTmdbLanguage()))
  const newDesign = useNewDesign()
  const { genresById } = useGenres('movie')
  const kp = useKinopoiskSearch('movie', Number(movieId), movie?.imdb_id)
  useWatchOnArrival(movie !== null, kp.watch)

  if (status === 'idle' || status === 'loading') {
    return <DetailsSkeleton label={t('details.loadingMovie')} />
  }

  if (status === 'error') {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <>
        <BackButton />
        <ErrorState
          icon={notFound ? 'film' : 'alert'}
          title={t(notFound ? 'details.movieNotFound' : 'details.movieError')}
          body={notFound ? t('details.notFoundBody') : error.message}
          onRetry={notFound ? undefined : reload}
          secondary={
            <ButtonLink to="/movies" icon="compass">
              {t('details.browseMovies')}
            </ButtonLink>
          }
        />
      </>
    )
  }

  if (newDesign) {
    return (
      <article>
        <title>{t('details.pageTitle', { title: movie.title })}</title>
        <MoviePage key={movie.id} movie={movie} kp={kp} />
      </article>
    )
  }

  const crew = keyCrew(movie.credits.crew)
  const cast = movie.credits.cast
  const trailer = pickTrailer(movie.videos.results)
  const recommendations = movie.recommendations.results.slice(0, MAX_RECOMMENDATIONS).map(fromMovie)
  const countries = movie.production_countries.map((c) => c.name).join(', ')

  const movieMedia = movieToLibraryMedia(movie)

  return (
    <article>
      {/* React 19 hoists <title> into <head> — no document.title side effect needed. */}
      <title>{t('details.pageTitle', { title: movie.title })}</title>

      <TitleHero
        back={<BackButton />}
        title={movie.title}
        originalTitle={movie.original_title}
        tagline={movie.tagline}
        posterPath={movie.poster_path}
        backdropPath={movie.backdrop_path}
        fallbackIcon="film"
        genres={movie.genres}
        genreTo={(id) => `/movies?genre=${id}`}
        ratings={
          <TitleRatings
            mediaType="movie"
            tmdbId={movie.id}
            imdbId={movie.imdb_id}
            tmdbRating={movie.vote_average}
            tmdbVotes={movie.vote_count}
          />
        }
        score={<YourScore media={movieMedia} />}
        meta={[
          getYear(movie.release_date),
          formatRuntime(movie.runtime),
          // "Released" is the normal case; only unusual statuses are worth a mention.
          movie.status !== 'Released' && tmdbStatusLabel(movie.status),
        ]}
        overview={overviewOf(movie)}
        facts={[
          { label: t('details.releaseDate'), value: formatDate(movie.release_date) ?? '' },
          {
            label: t('details.originalLanguage'),
            value: movie.original_language ? languageName(movie.original_language) : '',
          },
          { label: t('details.country'), value: countries },
        ].filter((fact) => fact.value)}
        actions={
          <>
            <Button
              variant="primary"
              icon="play"
              onClick={() => void kp.watch()}
              loading={kp.step === 'searching'}
              disabled={kp.step === 'found'}
            >
              {t('details.watchAction')}
            </Button>
            <WatchOnTvButton kp={kp} media={movieMedia} disabled={kp.step === 'found'} />
            <PlanMovieButton media={movieMedia} />
            <LibraryButton media={movieMedia} />
            <AddToListButton media={libraryToListMedia(movieMedia)} />
          </>
        }
      />

      <WatchPanel kp={kp} media={movieMedia} />

      <FactTiles
        label={t('details.keyFacts')}
        facts={[
          { label: t('details.director'), value: directorsOf(movie.credits.crew) },
          { label: t('details.budget'), value: formatMoney(movie.budget) },
          { label: t('details.revenue'), value: formatMoney(movie.revenue) },
          { label: t('details.runtime'), value: formatRuntime(movie.runtime) },
        ]}
      />

      <Section title={t('watch.title')}>
        <WhereToWatch providers={movie['watch/providers']} />
      </Section>

      {trailer && (
        <Section title={t('details.trailer')}>
          <Trailer video={trailer} title={movie.title} />
        </Section>
      )}

      {crew.length > 0 && (
        <Section title={tPerson('crewLabel')}>
          <CrewList crew={crew} />
          <FullCrew crew={movie.credits.crew} />
        </Section>
      )}

      {cast.length > 0 && (
        <Section title={t('details.cast')}>
          <CastList cast={cast} />
        </Section>
      )}

      {movie.belongs_to_collection && (
        <CollectionBlock collection={movie.belongs_to_collection} currentId={movie.id} />
      )}

      {recommendations.length > 0 && (
        <Section title={t('details.recommended')}>
          <MediaGrid
            items={recommendations}
            genresById={genresById}
            label={t('details.recommendations')}
            layout="row"
          />
        </Section>
      )}
    </article>
  )
}
