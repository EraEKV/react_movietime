import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useDirectory, useDirectoryEntry } from '../../hooks/useDirectory'
import {
  useFriendActions,
  useFriendLists,
  useFriendRequests,
  useFriends,
  useMe,
  useNow,
} from '../../hooks/useFriends'
import { useKnownPeople } from '../../hooks/useKnownPeople'
import { imageUrl } from '../../shared/api/tmdb'
import { useTimedState } from '../../shared/hooks/useTimedState'
import { noticeFromState } from '../../shared/lib/notice'
import { cx } from '../../shared/lib/cx'
import Banner from '../../shared/ui/Banner/Banner'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import SearchBar from '../../shared/ui/SearchBar/SearchBar'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import Toast from '../../shared/ui/Toast/Toast'
import type { DirectoryPerson, Friend, FriendRequest, PersonCard } from '../../types/friends'
import type { ListsReach } from '../../services/listsService'
import { byPresence, friendErrorMessage, isOnline, presenceLabel } from '../../utils/friends'
import AddFriendDialog from '../Friends/AddFriendDialog'
import FriendAvatar from '../Friends/FriendAvatar'
import ListedBanner from '../Users/ListedBanner'
import RelationButton, { type Known } from '../Users/RelationButton'
import styles from './NewPeople.module.css'

type Say = (text: string, error?: boolean) => void

/** People: friends who are online first, requests, the rest, and everyone who shows themselves. */
export default function PeoplePage() {
  const { t } = useTranslation('friends')
  const me = useMe()
  const location = useLocation()
  const passed = noticeFromState(location.state)
  const [toast, showToast] = useTimedState<{ text: string; error?: boolean }>(
    5000,
    passed ? { text: passed } : null,
  )
  const say: Say = (text, error) => showToast({ text, error })
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [adding, setAdding] = useState(false)
  const { status, friends, retry } = useFriends()
  const requests = useFriendRequests()
  const now = useNow()

  const sorted = friends?.toSorted(byPresence) ?? []
  const online = sorted.filter((friend) => isOnline(friend.presence))
  const offline = sorted.filter((friend) => !isOnline(friend.presence))
  // Nobody online (or no live connection): the closest people get the cards.
  const cards = online.length > 0 ? online : sorted.slice(0, 3)
  const rest = online.length > 0 ? offline : sorted.slice(3)
  const known = new Set(sorted.map((friend) => friend.uid))
  const incoming = requests.incoming.filter((request) => !known.has(request.fromUid))

  return (
    <section className={styles.page} aria-labelledby="people-title">
      <title>{t('pageTitle')}</title>
      <header className={styles.header}>
        <div>
          <h1 id="people-title">{t('people.title')}</h1>
          <p>{t('people.subtitle')}</p>
        </div>
        {me && (
          <>
            <div className={styles.search}>
              <SearchBar
                query={query}
                onSearch={(q) => setParams(q ? { q } : {}, { replace: true })}
                label={t('users.search')}
                placeholder={t('people.search')}
              />
            </div>
            <Button variant="primary" icon="link" onClick={() => setAdding(true)}>
              {t('people.invite')}
            </Button>
          </>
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
          {query === '' && (
            <div className={styles.columns}>
              <section aria-labelledby="friends-online">
                <h2 id="friends-online">
                  {t(online.length > 0 ? 'people.online' : 'people.unknown')}{' '}
                  {cards.length > 0 && (
                    <small>{online.length > 0 ? online.length : sorted.length}</small>
                  )}
                </h2>
                {status === 'error' ? (
                  <ErrorState title={t('loadError')} onRetry={retry} headingLevel="h3" />
                ) : !friends ? (
                  <div className={styles.friends}>
                    <Skeleton height={300} radius="lg" />
                    <Skeleton height={300} radius="lg" />
                  </div>
                ) : friends.length === 0 ? (
                  <EmptyState
                    icon="users"
                    title={t('emptyTitle')}
                    body={t('emptyBody')}
                    headingLevel="h3"
                    actions={
                      <Button variant="primary" icon="link" onClick={() => setAdding(true)}>
                        {t('people.invite')}
                      </Button>
                    }
                  />
                ) : (
                  <ul className={styles.friends}>
                    {cards.map((friend) => (
                      <FriendCard key={friend.id} friend={friend} now={now} />
                    ))}
                  </ul>
                )}
              </section>
              {(incoming.length > 0 || requests.outgoing.length > 0 || rest.length > 0) && (
                <aside>
                  <Requests
                    incoming={incoming}
                    outgoing={requests.outgoing}
                    cards={requests.cards}
                    say={say}
                  />
                  {rest.length > 0 && (
                    <section aria-labelledby="friends-offline">
                      <h3 id="friends-offline">
                        {t(online.length > 0 ? 'people.offline' : 'others')}
                      </h3>
                      <ul className={styles.rest}>
                        {rest.map((friend) => (
                          <li key={friend.id}>
                            <Link to={`/friends/${friend.uid}`}>
                              <Who
                                card={friend.card}
                                name={friend.card?.name || t('someone')}
                                note={presenceLabel(friend.presence, now)}
                                size={40}
                              />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </aside>
              )}
            </div>
          )}
          <Everyone query={query} uid={me.uid} say={say} />
          <AddFriendDialog
            open={adding}
            onClose={() => setAdding(false)}
            incoming={incoming}
            outgoing={requests.outgoing}
            onDone={(text) => say(text)}
          />
        </>
      )}
      {toast && <Toast icon={toast.error ? 'alert' : 'check'}>{toast.text}</Toast>}
    </section>
  )
}

interface WhoProps {
  card: PersonCard | null
  name: string
  note?: string
  size: number
  online?: boolean
}

function Who({ card, name, note, size, online }: WhoProps) {
  return (
    <span className={styles.who}>
      <FriendAvatar card={card} fallbackName={name} online={online} size={size} />
      <span>
        <b>{name}</b>
        {note && <span>{note}</span>}
      </span>
    </span>
  )
}

/** The newest shelf of a person: three posters, its name and size. */
function TopShelf({ uid, reach }: { uid: string; reach: ListsReach }) {
  const { t } = useTranslation('friends')
  const lists = useFriendLists(uid, reach)
  if (lists.status === 'error') return <p className={styles.shelf}>{t('page.listsError')}</p>
  if (!lists.data) return <Skeleton height={140} radius="sm" />
  const list = lists.data.find((one) => one.pinned) ?? lists.data[0]
  if (!list) {
    return (
      <div className={styles.shelf}>
        <span className={cx(styles.covers, styles.empty)} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span>{t('people.noShelves')}</span>
      </div>
    )
  }
  return (
    <Link to={`/lists/${list.id}`} className={styles.shelf}>
      <span className={styles.covers} aria-hidden="true">
        {[0, 1, 2].map((i) => {
          const src = imageUrl(list.covers[i], 'w185')
          return <span key={i}>{src && <img src={src} alt="" loading="lazy" />}</span>
        })}
      </span>
      <span>
        <b>{list.name}</b> {list.itemCount}
      </span>
    </Link>
  )
}

function FriendCard({ friend, now }: { friend: Friend; now: number }) {
  const { t } = useTranslation('friends')
  const name = friend.card?.name || t('someone')
  const close = friend.closeness === 'close'
  return (
    <li className={styles.card}>
      <Link to={`/friends/${friend.uid}`}>
        <Who
          card={friend.card}
          name={name}
          note={[presenceLabel(friend.presence, now).trim(), close && t('people.close')]
            .filter(Boolean)
            .join(', ')}
          size={56}
          online={isOnline(friend.presence)}
        />
      </Link>
      <TopShelf uid={friend.uid} reach={close ? 'close' : 'friend'} />
      <ButtonLink to={`/planner/new?with=${friend.uid}`}>{t('people.askWatch')}</ButtonLink>
    </li>
  )
}

interface RequestsProps {
  incoming: FriendRequest[]
  outgoing: FriendRequest[]
  cards: Record<string, PersonCard | null>
  say: Say
}

function Requests({ incoming, outgoing, cards, say }: RequestsProps) {
  const { t } = useTranslation('friends')
  const actions = useFriendActions()
  const [busy, setBusy] = useState(false)
  if (incoming.length === 0 && outgoing.length === 0) return null

  async function act(action: () => Promise<void>, done?: string) {
    setBusy(true)
    try {
      await action()
      if (done) say(done)
    } catch (error) {
      say(friendErrorMessage(error), true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="friend-requests">
      <h2 id="friend-requests">{t('people.requests')}</h2>
      <ul className={styles.requests}>
        {incoming.map((request) => {
          const name = cards[request.fromUid]?.name || request.fromName
          return (
            <li key={request.id} className={styles.card}>
              <Who
                card={cards[request.fromUid] ?? null}
                name={name}
                note={t('people.wants')}
                size={40}
              />
              <div className={styles.answers}>
                <Button
                  disabled={busy}
                  aria-label={t('requests.acceptFrom', { name })}
                  onClick={() => void act(() => actions.accept(request), t('accepted', { name }))}
                >
                  {t('requests.accept')}
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  aria-label={t('requests.declineFrom', { name })}
                  onClick={() => void act(() => actions.deleteRequest(request))}
                >
                  {t('requests.decline')}
                </Button>
              </div>
            </li>
          )
        })}
        {outgoing.map((request) => {
          const name = request.toName || request.toEmail
          return (
            <li key={request.id} className={styles.sent}>
              <Who card={null} name={name} note={t('requests.outgoing')} size={40} />
              <Button
                variant="ghost"
                disabled={busy}
                aria-label={t('requests.cancelTo', { email: name })}
                onClick={() => void act(() => actions.deleteRequest(request))}
              >
                {t('requests.cancel')}
              </Button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Everyone who chose to be seen, with their newest public shelf. */
function Everyone({ query, uid, say }: { query: string; uid: string; say: Say }) {
  const { t } = useTranslation('friends')
  const directory = useDirectory(query)
  const entry = useDirectoryEntry(uid)
  const known = useKnownPeople()
  // Friends are above already; a search still finds them.
  const friends = new Set(query ? [] : known?.friendships.map((friend) => friend.uid))
  const people = directory.people.filter((person) => person.uid !== uid && !friends.has(person.uid))
  return (
    <section aria-labelledby="everyone">
      <div className={styles.everyoneHead}>
        <h2 id="everyone">{t('people.everyone')}</h2>
        {query === '' && entry.status === 'success' && (
          <ListedBanner uid={uid} listed={entry.data !== null} onMessage={say} />
        )}
      </div>
      {directory.status === 'error' ? (
        <ErrorState title={t('users.loadError')} onRetry={directory.retry} headingLevel="h3" />
      ) : directory.status === 'loading' ? (
        <div className={styles.everyone}>
          <Skeleton height={236} radius="lg" />
          <Skeleton height={236} radius="lg" />
          <Skeleton height={236} radius="lg" />
        </div>
      ) : people.length === 0 ? (
        <EmptyState
          icon="users"
          title={t(query ? 'users.nobodyFound' : 'users.emptyTitle')}
          body={t(query ? 'users.nobodyFoundBody' : 'users.emptyBody')}
          headingLevel="h3"
        />
      ) : (
        <ul className={styles.everyone}>
          {people.map((person) => (
            <PersonCardItem key={person.uid} person={person} known={known} say={say} />
          ))}
        </ul>
      )}
      {directory.hasMore && (
        <Button
          className={styles.more}
          loading={directory.busy}
          onClick={() =>
            void directory
              .loadMore()
              .catch((error: unknown) => say(friendErrorMessage(error), true))
          }
        >
          {t('users.showMore')}
        </Button>
      )}
    </section>
  )
}

function PersonCardItem({
  person,
  known,
  say,
}: {
  person: DirectoryPerson
  known: Known | null
  say: Say
}) {
  return (
    <li className={styles.card}>
      <div className={styles.top}>
        <Link to={`/users/${person.uid}`}>
          <Who card={person} name={person.name} size={44} />
        </Link>
        <RelationButton person={person} known={known} onMessage={say} />
      </div>
      <TopShelf uid={person.uid} reach="open" />
    </li>
  )
}
