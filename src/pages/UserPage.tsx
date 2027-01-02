import { useTranslation } from 'react-i18next'
import { Navigate, useParams } from 'react-router'
import FriendAvatar from '../components/Friends/FriendAvatar'
import { FriendShelves } from '../components/People/FriendSections'
import people from '../components/People/People.module.css'
import RelationButton from '../components/Users/RelationButton'
import { useDirectoryEntry } from '../hooks/useDirectory'
import { useMe } from '../hooks/useFriends'
import { useKnownPeople } from '../hooks/useKnownPeople'
import { useTimedState } from '../shared/hooks/useTimedState'
import BackButton from '../shared/ui/BackButton/BackButton'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import Toast from '../shared/ui/Toast/Toast'
import styles from './FriendsPage.module.css'
import NotFoundPage from './NotFoundPage'

/** /users/:uid: someone who isn't a friend yet, and their public lists. */
export default function UserPage() {
  const { t } = useTranslation(['friends', 'common'])
  const { uid = '' } = useParams()
  const me = useMe()
  const entry = useDirectoryEntry(me && uid)
  const known = useKnownPeople()
  const [toast, showToast] = useTimedState<{ text: string; error?: boolean }>(5000)

  // Friends see more of each other, on their own page.
  if (known?.friendships.some((f) => f.uid === uid)) {
    return <Navigate to={`/friends/${uid}`} replace />
  }
  if (entry.status === 'error') {
    return <ErrorState title={t('users.loadError')} onRetry={entry.retry} />
  }
  if (entry.status === 'loading') return <Skeleton height={320} radius="md" />
  const person = entry.data
  if (!person) {
    return <NotFoundPage title={t('users.missingTitle')} text={t('users.missingBody')} />
  }

  return (
    <article className={styles.wide} aria-labelledby="user-name">
      <title>{t('common:ui.pageTitle', { title: person.name })}</title>
      <BackButton />
      <header className={styles.person}>
        <FriendAvatar card={person} fallbackName={person.name} size={112} />
        <div className={styles.identity}>
          <h1 id="user-name" className={styles.name}>
            {person.name}
          </h1>
          {uid === me?.uid ? (
            <p className={styles.presence}>{t('users.thisIsYou')}</p>
          ) : (
            <RelationButton
              person={person}
              known={known}
              onMessage={(text, error) => showToast({ text, error })}
            />
          )}
        </div>
      </header>
      <div className={people.page}>
        <FriendShelves uid={uid} reach="open" />
      </div>
      {toast && <Toast icon={toast.error ? 'alert' : 'check'}>{toast.text}</Toast>}
    </article>
  )
}
