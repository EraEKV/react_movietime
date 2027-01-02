import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import PeoplePage from '../components/NewPeople/PeoplePage'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import AddFriendDialog from '../components/Friends/AddFriendDialog'
import FriendRow from '../components/Friends/FriendRow'
import Requests from '../components/Friends/Requests'
import styles from './FriendsPage.module.css'
import rows from '../components/Friends/Friends.module.css'
import { useFriendRequests, useFriends, useMe, useNow } from '../hooks/useFriends'
import { useTimedState } from '../shared/hooks/useTimedState'
import { noticeFromState } from '../shared/lib/notice'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../shared/ui/EmptyState/EmptyState'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import SectionHeader from '../shared/ui/SectionHeader/SectionHeader'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import Toast from '../shared/ui/Toast/Toast'
import type { Friend } from '../types/friends'
import { byPresence, isOnline } from '../utils/friends'

/** The current design. /friends: requests to answer, close friends, everyone else, and how to add one. */
function ClassicFriends() {
  const { t } = useTranslation('friends')
  const me = useMe()
  const { status, friends, retry } = useFriends()
  const requests = useFriendRequests()
  const now = useNow()
  const location = useLocation()
  const [adding, setAdding] = useState(false)
  const passed = noticeFromState(location.state)
  const [toast, showToast] = useTimedState<{ text: string; error?: boolean }>(
    5000,
    passed ? { text: passed } : null,
  )

  const sorted = friends?.toSorted(byPresence) ?? []
  const close = sorted.filter((f) => f.closeness === 'close')
  const others = sorted.filter((f) => f.closeness !== 'close')
  // A request from someone who became a friend another way has nothing left to ask.
  const known = new Set(sorted.map((f) => f.uid))
  const incoming = requests.incoming.filter((r) => !known.has(r.fromUid))
  // Without the live connection nobody's status is known: no "0 online" then.
  const live = sorted.some((f) => f.presence !== undefined)
  const online = sorted.filter((f) => isOnline(f.presence)).length

  const group = (id: string, title: string, people: Friend[]) =>
    people.length > 0 && (
      <section aria-labelledby={id}>
        <SectionHeader id={id} title={title} />
        <ul className={rows.list}>
          {people.map((friend) => (
            <li key={friend.id}>
              <FriendRow friend={friend} now={now} />
            </li>
          ))}
        </ul>
      </section>
    )

  const addButton = (
    <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
      {t('add.button')}
    </Button>
  )

  const findButton = (
    <ButtonLink to="/users" icon="search">
      {t('users.find')}
    </ButtonLink>
  )

  return (
    <section className={styles.page} aria-labelledby="friends-title">
      <title>{t('pageTitle')}</title>
      <header className={styles.header}>
        <div>
          <h1 id="friends-title" className={styles.title}>
            {t('title')}
          </h1>
          <p className={styles.subtitle}>
            {friends && friends.length > 0
              ? [t('count', { count: friends.length }), live && t('onlineCount', { count: online })]
                  .filter(Boolean)
                  .join(' · ')
              : ' '}
          </p>
        </div>
        {me && (
          <div className={styles.actions}>
            {findButton}
            {addButton}
          </div>
        )}
      </header>

      {!me ? (
        <Banner
          tone="warning"
          action={
            <ButtonLink to="/verify-email?redirect=/friends" size="sm">
              {t('verify')}
            </ButtonLink>
          }
        >
          {t('verifyBanner')}
        </Banner>
      ) : (
        <>
          <Requests
            incoming={incoming}
            outgoing={requests.outgoing}
            cards={requests.cards}
            onMessage={(text, error) => showToast({ text, error })}
          />
          {status === 'error' ? (
            <ErrorState title={t('loadError')} onRetry={retry} />
          ) : !friends ? (
            <Skeleton height={204} radius="md" />
          ) : friends.length === 0 ? (
            // With requests on screen the page isn't empty, and the header has the button.
            incoming.length + requests.outgoing.length === 0 && (
              <EmptyState
                icon="users"
                title={t('emptyTitle')}
                body={t('emptyBody')}
                actions={
                  <>
                    {addButton}
                    {findButton}
                  </>
                }
              />
            )
          ) : (
            <>
              {group('close-friends', t('close.group'), close)}
              {group('all-friends', t(close.length > 0 ? 'others' : 'all'), others)}
            </>
          )}
          <AddFriendDialog
            open={adding}
            onClose={() => setAdding(false)}
            incoming={incoming}
            outgoing={requests.outgoing}
            onDone={(text) => showToast({ text })}
          />
        </>
      )}
      {toast && <Toast icon={toast.error ? 'alert' : 'check'}>{toast.text}</Toast>}
    </section>
  )
}

/** The new design has one page for friends and everybody else. */
export default function FriendsPage() {
  return useNewDesign() ? <PeoplePage /> : <ClassicFriends />
}
