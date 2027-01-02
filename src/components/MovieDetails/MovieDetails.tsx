import { useTranslation } from 'react-i18next'
import { useKinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useWatchOnArrival } from '../../hooks/useWatchOnArrival'
import { ApiError, endpoints } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import type { MovieDetails as MovieDetailsData } from '../../types/tmdb'
import { useTmdbLanguage } from '../../shared/hooks/useTmdbLanguage'
import BackButton from '../../shared/ui/BackButton/BackButton'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import DetailsSkeleton from '../DetailsSkeleton/DetailsSkeleton'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import MoviePage from '../TitlePage/MoviePage'

export default function MovieDetails({ movieId }: { movieId: string }) {
  const { t } = useTranslation('catalog')
  // One request: details + credits + videos + recommendations via append_to_response.
  const {
    status,
    data: movie,
    error,
    reload,
  } = useFetch<MovieDetailsData>(endpoints.movieDetails(movieId, useTmdbLanguage()))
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

  return (
    <article>
      <title>{t('details.pageTitle', { title: movie.title })}</title>
      <MoviePage key={movie.id} movie={movie} kp={kp} />
    </article>
  )
}
