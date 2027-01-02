import { useTranslation } from 'react-i18next'
import { endpoints, imageUrl } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import { getYear } from '../../shared/lib/format'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Section from '../../shared/ui/Section/Section'
import type { PersonDetails } from '../../types/tmdb'
import { mediaHref } from '../../utils/media'
import { buildFilmography, directedFilms, isoDay } from '../../utils/person'
import PosterCard from '../PosterCard/PosterCard'
import PosterRow, { PosterRowSkeleton } from '../PosterRow/PosterRow'

/** The rest is on the page of the director. */
const SHOWN = 4

/** Other films of the director, the best known first. Nothing when there are none. */
export default function MoreFrom({
  director,
  skip,
}: {
  director: { id: number; name: string }
  /** This film and those shown in the row above. */
  skip: ReadonlySet<number>
}) {
  const { t } = useTranslation('catalog')
  const { status, data } = useFetch<PersonDetails>(endpoints.person(director.id))
  const films = data
    ? directedFilms(
        buildFilmography(data.combined_credits.cast, data.combined_credits.crew),
        isoDay(new Date()),
      )
        .filter((film) => !skip.has(film.id) && film.posterPath)
        .toSorted((a, b) => b.popularity - a.popularity)
        .slice(0, SHOWN)
    : []
  if (status === 'error' || (data && films.length === 0)) return null
  const title = t('page.moreFrom', { name: director.name })
  return (
    <Section
      title={title}
      aside={
        <ButtonLink to={`/person/${director.id}`} variant="ghost">
          {t('page.allWorks')}
        </ButtonLink>
      }
    >
      {data ? (
        <PosterRow label={title} four>
          {films.map((film) => (
            <li key={film.key}>
              <PosterCard
                title={film.title}
                href={mediaHref('movie', film.id)}
                posterUrl={imageUrl(film.posterPath, 'w342')}
                year={getYear(film.date)}
                rating={film.rating}
                placeholderIcon="film"
              />
            </li>
          ))}
        </PosterRow>
      ) : (
        <PosterRowSkeleton count={SHOWN} four />
      )}
    </Section>
  )
}
