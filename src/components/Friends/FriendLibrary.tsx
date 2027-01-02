import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useFriendLibrary } from '../../hooks/useFriends'
import { useShowMore } from '../../shared/hooks/useShowMore'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import SelectField from '../../shared/ui/SelectField/SelectField'
import ShowMore from '../../shared/ui/ShowMore/ShowMore'
import type { LibraryEntry } from '../../types/library'
import { LIBRARY_STATUSES, type StatusFilter } from '../../utils/library'
import LibraryGrid from '../Library/LibraryGrid'
import SkeletonGrid from '../PosterCard/SkeletonGrid'
import type { FriendTabProps } from './FriendLists'
import styles from './Friends.module.css'

const PAGE = 24

/** The library is private for everyone but close friends: others see why it is empty. */
export default function FriendLibrary({ uid, name, close }: FriendTabProps) {
  const { t } = useTranslation('friends')
  return close ? (
    <Entries uid={uid} />
  ) : (
    <EmptyState
      icon="eye-off"
      title={t('page.libraryLocked')}
      body={t('page.libraryLockedBody', { name })}
      headingLevel="h3"
    />
  )
}

function Entries({ uid }: { uid: string }) {
  const { t } = useTranslation(['friends', 'library'])
  const library = useFriendLibrary(uid)
  const [params] = useSearchParams()
  const [status, setStatus] = useState<StatusFilter>(
    () => LIBRARY_STATUSES.find((one) => one.value === params.get('status'))?.value ?? 'all',
  )
  if (library.status === 'error') {
    return <ErrorState title={t('page.libraryError')} onRetry={library.retry} headingLevel="h3" />
  }
  if (!library.data) return <SkeletonGrid count={6} />
  if (library.data.length === 0) {
    return <EmptyState icon="bookmark" title={t('page.noLibrary')} headingLevel="h3" />
  }
  const shown = library.data
    .filter((entry) => status === 'all' || entry.status === status)
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <div className={styles.stack}>
      <SelectField
        label={t('library:filterByStatus')}
        value={status}
        options={[{ value: 'all' as const, label: t('library:all') }, ...LIBRARY_STATUSES]}
        onChange={setStatus}
        className={styles.filter}
      />
      <Grid key={status} entries={shown} />
    </div>
  )
}

/** Keyed by the filter above, so every status starts from its first titles. */
function Grid({ entries }: { entries: LibraryEntry[] }) {
  const { t } = useTranslation('friends')
  const { visible, collapsible, expanded, toggle } = useShowMore(entries, PAGE, PAGE)
  if (entries.length === 0) return <p className={styles.note}>{t('page.noneWithStatus')}</p>
  return (
    <>
      <LibraryGrid entries={visible} theirs />
      {collapsible && <ShowMore expanded={expanded} total={entries.length} onToggle={toggle} />}
    </>
  )
}
