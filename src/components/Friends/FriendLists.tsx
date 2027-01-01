import { useTranslation } from 'react-i18next'
import { useFriendLists } from '../../hooks/useFriends'
import type { ListsReach } from '../../services/listsService'
import EmptyState from '../../shared/ui/EmptyState/EmptyState'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import ListCard from '../ListCard/ListCard'
import ListCardSkeleton from '../ListCard/ListCardSkeleton'
import ListGrid from '../ListCard/ListGrid'

export interface FriendTabProps {
  uid: string
  name: string
  /** Close friends see everything, others only what is public. */
  close: boolean
}

interface FriendListsProps {
  uid: string
  name: string
  reach: ListsReach
}

export default function FriendLists({ uid, name, reach }: FriendListsProps) {
  const { t } = useTranslation('friends')
  const lists = useFriendLists(uid, reach)
  if (lists.status === 'error') {
    return <ErrorState title={t('page.listsError')} onRetry={lists.retry} headingLevel="h3" />
  }
  if (!lists.data) {
    return (
      <ListGrid>
        <li>
          <ListCardSkeleton />
        </li>
        <li>
          <ListCardSkeleton />
        </li>
      </ListGrid>
    )
  }
  if (lists.data.length === 0) {
    const close = reach === 'close'
    return (
      <EmptyState
        icon="list"
        title={t(close ? 'page.noLists' : 'page.noPublicLists')}
        body={close ? undefined : t('page.publicHint', { name })}
        headingLevel="h3"
      />
    )
  }
  return (
    <ListGrid label={t('page.lists')}>
      {lists.data.map((list) => (
        <li key={list.id}>
          <ListCard list={list} visitor />
        </li>
      ))}
    </ListGrid>
  )
}
