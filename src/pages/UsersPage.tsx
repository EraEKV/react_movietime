import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useSearchParams } from 'react-router'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import ListedBanner from '../components/Users/ListedBanner'
import PersonTile from '../components/Users/PersonTile'
import users from '../components/Users/Users.module.css'
import { useDirectory, useDirectoryEntry } from '../hooks/useDirectory'
import { useMe } from '../hooks/useFriends'
import { useKnownPeople } from '../hooks/useKnownPeople'
import { useTimedState } from '../shared/hooks/useTimedState'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../shared/ui/EmptyState/EmptyState'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import SearchBar from '../shared/ui/SearchBar/SearchBar'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import Toast from '../shared/ui/Toast/Toast'
import { friendErrorMessage } from '../utils/friends'
import styles from './FriendsPage.module.css'

/** /users: people who chose to be found, with their public lists and a button to add them. */
function ClassicUsers() {
  const { t } = useTranslation('friends')
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const directory = useDirectory(me && query)
  const entry = useDirectoryEntry(me?.uid ?? null)
  const known = useKnownPeople()
  const [toast, showToast] = useTimedState<{ text: string; error?: boolean }>(5000)
  const say = (text: string, error?: boolean) => showToast({ text, error })

  const people = directory.people.filter((person) => person.uid !== me?.uid)

  return (
    <section className={styles.wide} aria-labelledby="users-title">
      <title>{t('users.pageTitle')}</title>
      <header>
        <h1 id="users-title" className={styles.title}>
          {t('users.title')}
        </h1>
        <p className={styles.subtitle}>{t('users.subtitle')}</p>
      </header>

      {!me ? (
        <Banner
          tone="warning"
          action={
            <ButtonLink to="/verify-email?redirect=/users" size="sm">
              {t('verify')}
            </ButtonLink>
          }
        >
          {t('users.verifyBanner')}
        </Banner>
      ) : (
        <>
          {entry.status === 'success' && (
            <ListedBanner uid={me.uid} listed={entry.data !== null} onMessage={say} />
          )}
          <SearchBar
            query={query}
            onSearch={(q) => setParams(q ? { q } : {}, { replace: true })}
            label={t('users.search')}
            placeholder={t('users.placeholder')}
          />
          {directory.status === 'error' ? (
            <ErrorState title={t('users.loadError')} onRetry={directory.retry} />
          ) : directory.status === 'loading' ? (
            <div className={users.grid}>
              <Skeleton height={160} radius="md" />
              <Skeleton height={160} radius="md" />
              <Skeleton height={160} radius="md" />
            </div>
          ) : people.length === 0 && !directory.hasMore ? (
            <EmptyState
              icon="users"
              title={t(query ? 'users.nobodyFound' : 'users.emptyTitle')}
              body={t(query ? 'users.nobodyFoundBody' : 'users.emptyBody')}
            />
          ) : (
            <>
              <ul className={users.grid} aria-label={t('users.title')}>
                {people.map((person) => (
                  <PersonTile key={person.uid} person={person} known={known} onMessage={say} />
                ))}
              </ul>
              {directory.hasMore && (
                <Button
                  className={users.more}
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
            </>
          )}
        </>
      )}
      {toast && <Toast icon={toast.error ? 'alert' : 'check'}>{toast.text}</Toast>}
    </section>
  )
}

/** In the new design everyone is on the People page. */
export default function UsersPage() {
  const { search } = useLocation()
  return useNewDesign() ? <Navigate to={`/friends${search}`} replace /> : <ClassicUsers />
}
