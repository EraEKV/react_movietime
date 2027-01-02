import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { isRoomId, type RoomPeek } from '../../api/_lib/room'
import LocalAddress from '../components/IframePlayer/LocalAddress'
import JoinTicket from '../components/Room/JoinTicket'
import Room from '../components/Room/Room'
import RoomClosed from '../components/Room/RoomClosed'
import styles from '../components/Room/Door.module.css'
import { useExperiment } from '../hooks/useExperiment'
import { useMe } from '../hooks/useFriends'
import { track } from '../services/analytics'
import { peekRoom, RoomError } from '../services/roomService'
import { endpoints, imageUrl } from '../shared/api/tmdb'
import { useFetch } from '../shared/hooks/useFetch'
import { useMediaQuery } from '../shared/hooks/useMediaQuery'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import { useRequest } from '../shared/hooks/useRequest'
import { episodeCode } from '../shared/lib/format'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../shared/ui/EmptyState/EmptyState'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import { setExperiment } from '../storage/experimentsStorage'
import { rememberRoom, wasInRoom } from '../storage/roomStorage'
import type { MediaKey } from '../types/media'
import type { MovieBase, SeriesBase } from '../types/tmdb'
import { parseMediaKey } from '../utils/media'

/**
 * /room/:id: watching together. Signing in comes before it (ProtectedRoute brings people back
 * here), then a confirmed email, the consent to the beta test, and the door of the room.
 */
export default function RoomPage() {
  const { t } = useTranslation('room')
  const { id = '' } = useParams()
  const me = useMe()
  const on = useExperiment('together')
  const phone = useMediaQuery('(hover: none) and (pointer: coarse)')

  let content
  if (!isRoomId(id)) content = <RoomClosed reason="gone" onComeBack={() => {}} />
  else if (!me) {
    content = (
      <Banner
        tone="warning"
        action={
          <ButtonLink to={`/verify-email?redirect=${encodeURIComponent(`/room/${id}`)}`} size="sm">
            {t('gate.verify')}
          </ButtonLink>
        }
      >
        {t('gate.verifyBanner')}
      </Banner>
    )
  } else if (phone) {
    content = <EmptyState icon="tv" title={t('gate.phoneTitle')} body={t('gate.phoneBody')} />
  } else if (!on) {
    content = (
      <EmptyState
        icon="flask"
        title={t('gate.betaTitle')}
        body={t('gate.betaBody')}
        actions={
          <Button variant="primary" onClick={() => setExperiment('together', true)}>
            {t('gate.betaOn')}
          </Button>
        }
      />
    )
  } else content = <Door key={id} id={id} me={me.uid} />

  return (
    <>
      <title>{t('pageTitle')}</title>
      <LocalAddress />
      {content}
    </>
  )
}

/** Who invites and to what. Coming in is a tap: without one a browser plays no video. */
function Door({ id, me }: { id: string; me: string }) {
  const { t } = useTranslation('room')
  const [inside, setInside] = useState(() => wasInRoom(id))
  const [visit, setVisit] = useState(0)
  const [mic, setMic] = useState(false)
  const newDesign = useNewDesign()
  const peek = useRequest(id, () => peekRoom(id))

  function enter() {
    rememberRoom(id)
    setInside(true)
    setVisit(visit + 1)
  }

  if (peek.status === 'error') {
    const code = peek.error instanceof RoomError ? peek.error.code : ''
    return code === 'gone' || code === 'removed' ? (
      <RoomClosed reason={code} onComeBack={peek.reload} />
    ) : (
      <ErrorState title={t('gate.errorTitle')} onRetry={peek.reload} />
    )
  }
  if (peek.status !== 'success') return <Skeleton height={320} radius="lg" />
  const { video } = peek.data
  if (inside) {
    return (
      <Room
        key={visit}
        id={id}
        me={me}
        mediaKey={video.mediaKey as MediaKey}
        kpId={video.kpId}
        mic={mic}
        onComeBack={enter}
      />
    )
  }
  if (peek.data.full) return <RoomClosed reason="full" onComeBack={peek.reload} />
  if (newDesign) {
    return (
      <JoinTicket
        room={peek.data}
        onEnter={(withMic) => {
          track('join_room')
          setMic(withMic)
          enter()
        }}
      />
    )
  }
  return (
    <Lobby
      room={peek.data}
      onEnter={() => {
        track('join_room')
        enter()
      }}
    />
  )
}

function Lobby({ room, onEnter }: { room: RoomPeek; onEnter: () => void }) {
  const { t } = useTranslation('room')
  const { video, owner, people } = room
  const media = parseMediaKey(video.mediaKey)
  const film = media?.mediaType === 'movie'
  const id = media?.id ?? 0
  const movie = useFetch<MovieBase>(film ? endpoints.movieSummary(id) : null)
  const show = useFetch<SeriesBase>(film ? null : endpoints.seriesSummary(id))
  const poster = imageUrl(movie.data?.poster_path ?? show.data?.poster_path ?? null, 'w342')
  const title = movie.data?.title ?? show.data?.name ?? video.title
  return (
    <section className={styles.door} aria-labelledby="door-title">
      <div className={styles.poster}>
        {poster && <img src={poster} alt="" width={342} height={513} />}
      </div>
      <div className={styles.text}>
        <h1 id="door-title" className={styles.title}>
          {owner ? t('lobby.title', { name: owner }) : t('lobby.plain')}
        </h1>
        <p className={styles.what}>
          {title}
          {video.episode && ` · ${episodeCode(video.episode.season, video.episode.episode)}`}
        </p>
        <p className={styles.note}>
          {people.length > 0 ? t('lobby.inside', { names: people.join(', ') }) : t('lobby.empty')}
        </p>
        <p className={styles.note}>{t('lobby.note')}</p>
        <Button variant="primary" size="lg" icon="play" onClick={onEnter}>
          {t('lobby.enter')}
        </Button>
      </div>
    </section>
  )
}
