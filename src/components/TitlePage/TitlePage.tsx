import { lazy, Suspense, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../hooks/useAuth'
import { useExperiment } from '../../hooks/useExperiment'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { loginPath } from '../../shared/lib/redirect'
import { useMediaQuery } from '../../shared/hooks/useMediaQuery'
import ActionButton from '../../shared/ui/ActionButton/ActionButton'
import Button from '../../shared/ui/Button/Button'
import type { LibraryMedia } from '../../types/library'
import type { EpisodeRef } from '../../types/player'
import type { Genre, WatchProviders } from '../../types/tmdb'
import { mediaKey } from '../../utils/media'
import type { SeriesInfo } from '../WatchPanel/TitlePlayer'
import WatchPanel from '../WatchPanel/WatchPanel'
import { NewTicket } from '../Ticket/Ticket'
import WhereToWatch from '../WhereToWatch/WhereToWatch'
import { Box } from './Facts'
import SectionBar from './SectionBar'
import TitleCover from './TitleCover'
import styles from './TitlePage.module.css'

const TogetherAction = lazy(() => import('../Tonight/TogetherAction'))
const TitleTicket = lazy(() => import('./TitleTicket'))
const TitleFriends = lazy(() => import('./TitleFriends'))

interface TitlePageProps {
  media: LibraryMedia
  kp: KinopoiskSearch
  backdropPath: string | null
  genres: Genre[]
  genreTo: (genreId: number) => string
  line: string
  ratings: ReactNode
  overview: string
  /** What the play button says: to start or to go on, and what comes of it. */
  watch: { title: string; note: string }
  series?: SeriesInfo
  /** An episode picked on the page; the player opens on it. */
  start?: { id: number; episode: EpisodeRef } | null
  /** Opens the player; the page scrolls to it. */
  onWatch: () => void
  /** Where the person stopped; none for a title that wasn't begun. */
  progress: ReactNode
  /** The left column, one part under another, in the order of the bar above them. */
  parts: { id: string; label: string; content: ReactNode }[]
  providers: WatchProviders | undefined
  /** More boxes beside the page. */
  boxes: ReactNode
}

/**
 * A film or a series in the new design: a cover with the actions, a floating bar of sections,
 * the page itself on the left and what to check on the right.
 */
export default function TitlePage(props: TitlePageProps) {
  const { media, kp, watch, series, start, progress, parts, providers, boxes } = props
  const { t } = useTranslation('catalog')
  const { user } = useAuth()
  const player = useRef<HTMLDivElement>(null)
  const phone = useMediaQuery('(hover: none) and (pointer: coarse)')
  // Rooms are for a computer and for those who turned them on (see TogetherButton).
  const canTogether = useExperiment('together') && Boolean(user?.emailVerified) && !phone
  const opened = kp.step === 'found'

  function open() {
    if (opened || kp.step === 'manual') {
      player.current?.scrollIntoView({ behavior: 'smooth' })
    } else {
      props.onWatch()
    }
  }

  const key = mediaKey(media.mediaType, media.tmdbId)
  const planPath = `/planner/new?${media.mediaType === 'tv' ? 'series' : 'movie'}=${media.tmdbId}`
  const planTo = user ? planPath : loginPath(planPath)
  const action = { onClick: open, busy: kp.step === 'searching' }
  const alone = <ActionButton tone="main" icon="play" {...watch} {...action} />
  // The open player has the same episodes above its video.
  const shown = opened ? parts.filter(({ id }) => id !== 'episodes') : parts
  const sections = [
    ...shown.map(({ id, label }) => ({ id, label })),
    { id: 'where', label: t('watch.title') },
  ]

  return (
    <div className={styles.page}>
      <TitleCover
        media={media}
        kp={kp}
        backdropPath={props.backdropPath}
        genres={props.genres}
        genreTo={props.genreTo}
        line={props.line}
        ratings={props.ratings}
        overview={props.overview}
        watch={
          canTogether ? (
            <Suspense fallback={alone}>
              <TogetherAction
                action={action}
                alone={alone}
                beside={<ActionButton icon="play" {...watch} {...action} />}
              />
            </Suspense>
          ) : (
            alone
          )
        }
      />
      <SectionBar
        sections={sections}
        action={
          <Button
            variant="primary"
            icon="play"
            className={styles.barWatch}
            loading={kp.step === 'searching'}
            onClick={open}
          >
            {t('details.watchAction')}
          </Button>
        }
      />

      <div ref={player} className={styles.player}>
        <WatchPanel kp={kp} media={media} series={series} start={start} />
      </div>

      <div className={styles.columns}>
        <div className={styles.main}>
          {shown.map(({ id, content }) => (
            <div key={id} id={id} className={styles.part}>
              {content}
            </div>
          ))}
        </div>
        <aside className={styles.aside}>
          {progress}
          <div className={styles.ticket}>
            {user ? (
              <Suspense fallback={<NewTicket to={planTo} />}>
                <TitleTicket media={media} to={planTo} />
              </Suspense>
            ) : (
              <NewTicket to={planTo} />
            )}
          </div>
          {user && (
            <Suspense fallback={null}>
              <TitleFriends titleKey={key} id="friends" />
            </Suspense>
          )}
          <Box title={t('watch.title')} id="where">
            <WhereToWatch providers={providers} />
          </Box>
          {boxes}
        </aside>
      </div>

      {/* Phones: always at hand, in the place of the tab bar, until the player is open. */}
      {!opened && (
        <div className={styles.bottom} data-bottom-bar>
          <Button
            variant="primary"
            size="lg"
            icon="play"
            block
            loading={kp.step === 'searching'}
            onClick={open}
          >
            {watch.title}
          </Button>
        </div>
      )}
    </div>
  )
}
