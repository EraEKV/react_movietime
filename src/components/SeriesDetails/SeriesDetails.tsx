import { useTranslation } from 'react-i18next'

import { ApiError, endpoints } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import type { SeriesDetails as SeriesDetailsData } from '../../types/tmdb'
import { useTmdbLanguage } from '../../shared/hooks/useTmdbLanguage'
import { useKinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useWatchOnArrival } from '../../hooks/useWatchOnArrival'
import BackButton from '../../shared/ui/BackButton/BackButton'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import SeriesPage from '../TitlePage/SeriesPage'
import DetailsSkeleton from '../DetailsSkeleton/DetailsSkeleton'

export default function SeriesDetails({ seriesId }: { seriesId: string }) {
  const { t } = useTranslation(['catalog', 'common'])
  // One request: details + credits + aggregate credits + videos + recommendations via append_to_response.
  const {
    status,
    data: series,
    error,
    reload,
  } = useFetch<SeriesDetailsData>(endpoints.seriesDetails(seriesId, useTmdbLanguage()))
  const kp = useKinopoiskSearch('tv', Number(seriesId), series?.external_ids?.imdb_id)
  useWatchOnArrival(series !== null, kp.watch)

  if (status === 'idle' || status === 'loading') {
    return <DetailsSkeleton label={t('details.loadingSeries')} />
  }

  if (status === 'error') {
    const notFound = error instanceof ApiError && error.status === 404
    return (
      <>
        <BackButton />
        <ErrorState
          icon={notFound ? 'tv' : 'alert'}
          title={t(notFound ? 'details.seriesNotFound' : 'details.seriesError')}
          body={notFound ? t('details.notFoundBody') : error.message}
          onRetry={notFound ? undefined : reload}
          secondary={
            <ButtonLink to="/series" icon="compass">
              {t('details.browseSeries')}
            </ButtonLink>
          }
        />
      </>
    )
  }

  return (
    <article>
      <title>{t('details.pageTitle', { title: series.name })}</title>
      <SeriesPage key={series.id} series={series} kp={kp} />
    </article>
  )
}
