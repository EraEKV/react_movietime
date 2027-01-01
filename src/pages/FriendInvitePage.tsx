import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { useFriendActions, useFriends, useMe } from '../hooks/useFriends'
import Avatar from '../shared/ui/Avatar/Avatar'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../shared/ui/EmptyState/EmptyState'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import type { FriendInvite } from '../types/friends'
import { friendErrorMessage, isInviteCode } from '../utils/friends'
import styles from './FriendsPage.module.css'

type Loaded = { invite: FriendInvite | null } | 'error' | null

/** /friends/invite/:code: a friend's link. Agreeing here makes the two friends at once. */
export default function FriendInvitePage() {
  const { t } = useTranslation('friends')
  const { code } = useParams()
  const me = useMe()
  const uid = me?.uid
  const { friends } = useFriends()
  const actions = useFriendActions()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<Loaded>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const load = useEffectEvent(async (): Promise<Loaded> => {
    return { invite: isInviteCode(code) ? await actions.loadInvite(code) : null }
  })

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    load().then(
      (result) => !cancelled && setLoaded(result),
      () => !cancelled && setLoaded('error'),
    )
    return () => {
      cancelled = true
    }
  }, [uid, code])

  const title = <title>{t('invite.pageTitle')}</title>

  if (!me) {
    const here = `/friends/invite/${code ?? ''}`
    return (
      <div className={styles.page}>
        {title}
        <Banner
          tone="warning"
          action={
            <ButtonLink to={`/verify-email?redirect=${encodeURIComponent(here)}`} size="sm">
              {t('verify')}
            </ButtonLink>
          }
        >
          {t('verifyBanner')}
        </Banner>
      </div>
    )
  }
  if (loaded === 'error') {
    return (
      <>
        {title}
        <ErrorState title={t('invite.error')} onRetry={() => window.location.reload()} />
      </>
    )
  }
  if (!loaded || !friends) return <Skeleton height={240} radius="md" />

  const { invite } = loaded
  const toFriends = <ButtonLink to="/friends">{t('invite.toFriends')}</ButtonLink>
  if (!invite) {
    return (
      <>
        {title}
        <EmptyState
          icon="link"
          title={t('invite.goneTitle')}
          body={t('invite.goneBody')}
          actions={toFriends}
        />
      </>
    )
  }
  if (invite.ownerUid === me.uid) {
    return (
      <>
        {title}
        <EmptyState
          icon="link"
          title={t('invite.ownTitle')}
          body={t('invite.ownBody')}
          actions={toFriends}
        />
      </>
    )
  }
  const name = invite.ownerName || t('someone')
  const already = friends.some((f) => f.uid === invite.ownerUid)

  async function accept(found: FriendInvite) {
    setBusy(true)
    setError(null)
    try {
      await actions.acceptInvite(code ?? '', found)
      navigate(`/friends/${found.ownerUid}`, { replace: true })
    } catch (e) {
      setError(friendErrorMessage(e))
      setBusy(false)
    }
  }

  return (
    <section className={styles.invite} aria-labelledby="invite-title">
      {title}
      <Avatar name={name} size={96} />
      <h1 id="invite-title" className={styles.name}>
        {t(already ? 'invite.alreadyTitle' : 'invite.title', { name })}
      </h1>
      {!already && <p className={styles.inviteText}>{t('invite.body', { name })}</p>}
      {error && (
        <div role="alert">
          <Banner tone="warning">{error}</Banner>
        </div>
      )}
      <div className={styles.inviteActions}>
        {already ? (
          <ButtonLink to={`/friends/${invite.ownerUid}`} variant="primary">
            {t('invite.open')}
          </ButtonLink>
        ) : (
          <>
            <Button
              variant="primary"
              size="lg"
              icon="check"
              loading={busy}
              onClick={() => void accept(invite)}
            >
              {t('invite.accept')}
            </Button>
            <ButtonLink to="/" size="lg">
              {t('invite.later')}
            </ButtonLink>
          </>
        )}
      </div>
    </section>
  )
}
