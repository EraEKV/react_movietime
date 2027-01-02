import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { isRoomId } from '../../api/_lib/room'
import LocalAddress from '../components/IframePlayer/LocalAddress'
import JoinTicket from '../components/Room/JoinTicket'
import Room from '../components/Room/Room'
import RoomClosed from '../components/Room/RoomClosed'
import { useExperiment } from '../hooks/useExperiment'
import { useMe } from '../hooks/useFriends'
import { track } from '../services/analytics'
import { peekRoom, RoomError } from '../services/roomService'
import { useMediaQuery } from '../shared/hooks/useMediaQuery'
import { useRequest } from '../shared/hooks/useRequest'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../shared/ui/EmptyState/EmptyState'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import { setExperiment } from '../storage/experimentsStorage'
import { rememberRoom, wasInRoom } from '../storage/roomStorage'
import type { MediaKey } from '../types/media'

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
