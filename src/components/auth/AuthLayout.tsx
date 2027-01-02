import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { endpoints, imageUrl } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import { useSystemThemeSync } from '../../hooks/useTheme'
import type { Paginated, SeriesListItem } from '../../types/tmdb'
import Logo from '../../shared/ui/Logo/Logo'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import styles from './AuthLayout.module.css'

const MOSAIC_SIZE = 9
/** The new design: columns of a wall that runs over the edges. */
const WALL_SIZE = 20
const POPULAR = endpoints.discoverSeries({ sortBy: 'popularity.desc', minVotes: 300 })

/** Decorative poster wall for the desktop side panel; hidden from screen readers. */
function PosterMosaic() {
  const { status, data } = useFetch<Paginated<SeriesListItem>>(POPULAR)
  const posters =
    status === 'success'
      ? data.results.filter((s) => s.poster_path).slice(0, MOSAIC_SIZE)
      : Array.from({ length: MOSAIC_SIZE }, () => null)

  return (
    <div className={styles.mosaic} aria-hidden="true">
      {posters.map((series, i) =>
        series ? (
          <img key={series.id} src={imageUrl(series.poster_path) ?? ''} alt="" loading="lazy" />
        ) : (
          <Skeleton key={i} ratio="2 / 3" radius="sm" />
        ),
      )}
    </div>
  )
}

/** The side of the new design: posters from edge to edge and a ticket with a seat. */
function PosterWall() {
  const { t } = useTranslation(['auth', 'home', 'room'])
  const { data } = useFetch<Paginated<SeriesListItem>>(POPULAR)
  const titles = (data?.results ?? []).filter((series) => series.poster_path)
  const first = titles[0]
  return (
    <aside className={styles.wallSide}>
      <div className={styles.wall} aria-hidden="true">
        {Array.from({ length: WALL_SIZE }, (_, i) => {
          const series = titles[i % Math.max(1, titles.length)]
          return (
            <span key={i}>
              {series && <img src={imageUrl(series.poster_path, 'w342') ?? ''} alt="" />}
            </span>
          )
        })}
      </div>
      <div className={styles.seat}>
        <div className={styles.seatTicket} aria-hidden="true">
          <span className={styles.seatPoster}>
            {first && <img src={imageUrl(first.poster_path, 'w342') ?? ''} alt="" />}
          </span>
          <span className={styles.seatMain}>
            <small>Movietime · {t('home:tonight.tickets.session')}</small>
            <b>{first?.name ?? 'Movietime'}</b>
            <span>{t('room:entry.today')}, 21:00</span>
          </span>
          <span className={styles.seatStub}>
            <small>{t('seat.seat')}</small>
            <b>M·01</b>
            <i />
          </span>
        </div>
        <p className={styles.seatTitle}>{t('seat.seatTitle')}</p>
        <p>{t('seat.seatNote')}</p>
      </div>
    </aside>
  )
}

/**
 * Layout route for login, signup and verify-email: a split screen, on mobile only the form.
 * Being a parent route, it stays mounted while the guards and pages inside it change.
 */
export default function AuthLayout() {
  const { t } = useTranslation('auth')
  // These pages live outside the main Layout, so they follow the OS theme themselves.
  useSystemThemeSync()
  const newDesign = useNewDesign()

  if (newDesign) {
    return (
      <div className={styles.split}>
        <main id="main" className={styles.formSide}>
          <div className={styles.content}>
            <Logo />
            <Outlet />
          </div>
        </main>
        <PosterWall />
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <aside className={styles.panel}>
        <Logo />
        <PosterMosaic />
        <p className={styles.pitch}>{t('pitch')}</p>
      </aside>

      <main id="main" className={styles.main}>
        <div className={styles.mobileLogo}>
          <Logo />
        </div>
        <div className={styles.content}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
