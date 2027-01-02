import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_PEOPLE, type RoomPeek } from '../../../api/_lib/room'
import { useAuth } from '../../hooks/useAuth'
import { usePosterTint } from '../../hooks/usePosterTint'
import { useTheme } from '../../hooks/useTheme'
import { endpoints, imageUrl } from '../../shared/api/tmdb'
import { useFetch } from '../../shared/hooks/useFetch'
import { cx } from '../../shared/lib/cx'
import Avatar from '../../shared/ui/Avatar/Avatar'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import Icon from '../../shared/ui/Icon/Icon'
import { selectAvatar } from '../../store/authSlice'
import { useAppSelector } from '../../store/hooks'
import type { MovieBase, SeriesBase } from '../../types/tmdb'
import { mediaHref, parseMediaKey } from '../../utils/media'
import styles from './JoinTicket.module.css'

interface JoinTicketProps {
  room: RoomPeek
  /** `mic`: also into the voice chat at once. */
  onEnter: (mic: boolean) => void
}

/**
 * The way into a room: a ticket whose stub tears off, then the hall with its
 * seats. Two taps, and the second one lets the browser play the video with sound.
 */
export default function JoinTicket({ room, onEnter }: JoinTicketProps) {
  const { t } = useTranslation(['room', 'home'])
  const { video, owner, people, inside = false } = room
  const { theme } = useTheme()
  const { user } = useAuth()
  const avatar = useAppSelector(selectAvatar)
  const media = parseMediaKey(video.mediaKey)
  const film = media?.mediaType === 'movie'
  const id = media?.id ?? 0
  const movie = useFetch<MovieBase>(film ? endpoints.movieSummary(id) : null)
  const show = useFetch<SeriesBase>(film ? null : endpoints.seriesSummary(id))
  const data = movie.data ?? show.data
  const title = movie.data?.title ?? show.data?.name ?? video.title
  usePosterTint(data ? data.poster_path : undefined, [], theme)

  // The ticket, its stub falling, the hall. Without animations the hall is there at once.
  const [step, setStep] = useState<'ticket' | 'torn' | 'hall'>('ticket')
  const [mic, setMic] = useState(false)

  function tear() {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setStep(still ? 'hall' : 'torn')
  }

  if (step === 'hall') {
    const backdrop = imageUrl(data?.backdrop_path ?? null, 'w1280')
    const free = Math.max(0, MAX_PEOPLE - people.length - 1)
    return (
      // The key: without it the button of the ticket would become this one and take no focus.
      <section key="hall" className={styles.hall} aria-labelledby="hall-title">
        <div className={styles.screen}>{backdrop && <img src={backdrop} alt="" />}</div>
        <ul className={styles.seats} aria-label={t('entry.seats')}>
          {[...people, null].map((name, i) => (
            <li key={`${i}-${name}`} style={{ '--n': i } as React.CSSProperties}>
              <span className={styles.face}>
                {name === null ? (
                  <Avatar
                    name={user?.displayName || user?.email || ''}
                    photoUrl={user?.photoURL}
                    avatar={avatar}
                    size={92}
                  />
                ) : (
                  <Avatar name={name} size={92} />
                )}
              </span>
              <b>{name ?? t('panel.you')}</b>
            </li>
          ))}
          {Array.from({ length: free }, (_, i) => (
            <li key={i} className={styles.free} style={{ '--n': people.length + 1 + i } as never}>
              <span className={styles.face} />
              <span>{t('entry.free')}</span>
            </li>
          ))}
        </ul>
        <h1 id="hall-title">
          {t(people.length > 0 ? 'entry.hall' : inside ? 'entry.hallOnlyYou' : 'entry.hallAlone')}
        </h1>
        <p>{t('entry.hallNote')}</p>
        <div className={styles.actions}>
          <Button
            size="lg"
            icon={mic ? 'mic' : 'mic-off'}
            aria-pressed={mic}
            onClick={() => setMic(!mic)}
          >
            {t(mic ? 'entry.micOn' : 'entry.mic')}
          </Button>
          <Button autoFocus variant="primary" size="lg" icon="play" onClick={() => onEnter(mic)}>
            {t('entry.start')}
          </Button>
        </div>
      </section>
    )
  }

  const poster = imageUrl(data?.poster_path ?? null, 'w500')
  return (
    <section
      className={cx(styles.entry, step === 'torn' && styles.torn)}
      aria-labelledby="door-title"
    >
      <div
        className={styles.ticket}
        onAnimationEnd={(event) => {
          // The ticket itself goes last, after its stub.
          if (event.target === event.currentTarget && step === 'torn') setStep('hall')
        }}
      >
        <div className={styles.poster}>
          {poster ? <img src={poster} alt="" /> : <Icon name={film ? 'film' : 'tv'} size={40} />}
        </div>
        <div className={styles.main}>
          <small>Movietime · {t('home:tonight.tickets.session')}</small>
          <b className={styles.title}>{title}</b>
          <dl>
            <div>
              <dt>{t('home:tonight.tickets.date')}</dt>
              <dd>{t('entry.today')}</dd>
            </div>
            <div>
              <dt>{t('home:tonight.tickets.time')}</dt>
              <dd>{t('entry.now')}</dd>
            </div>
          </dl>
        </div>
        <div className={styles.stub}>
          <small>{t(video.episode ? 'home:tonight.tickets.episode' : 'entry.inHall')}</small>
          <b>
            {video.episode
              ? `${video.episode.season}×${String(video.episode.episode).padStart(2, '0')}`
              : `${people.length + Number(inside)}/${MAX_PEOPLE}`}
          </b>
          <i aria-hidden="true" />
        </div>
      </div>
      <h1 id="door-title">{t('entry.heading')}</h1>
      <p>
        {inside
          ? t('entry.already')
          : owner
            ? t('entry.calls', { name: owner })
            : t('entry.callsPlain')}
      </p>
      {(people.length > 0 || !inside) && (
        <p className={styles.inside}>
          {people.length > 0 ? t('lobby.inside', { names: people.join(', ') }) : t('lobby.empty')}
        </p>
      )}
      <div className={styles.actions}>
        <ButtonLink to={media ? mediaHref(media.mediaType, id) : '/'} size="lg">
          {t('entry.no')}
        </ButtonLink>
        <Button variant="primary" size="lg" icon="ticket" disabled={step === 'torn'} onClick={tear}>
          {t('entry.go')}
        </Button>
      </div>
    </section>
  )
}
