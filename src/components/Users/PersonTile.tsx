import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFriendLists } from '../../hooks/useFriends'
import Card from '../../shared/ui/Card/Card'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import type { DirectoryPerson } from '../../types/friends'
import { titlesCount } from '../../utils/lists'
import FriendAvatar from '../Friends/FriendAvatar'
import RelationButton, { type Known } from './RelationButton'
import styles from './Users.module.css'

const PREVIEW = 3

interface PersonTileProps {
  person: DirectoryPerson
  known: Known | null
  onMessage: (text: string, error?: boolean) => void
}

/** Someone on the Users page: who they are, their newest public lists, and adding them. */
export default function PersonTile({ person, known, onMessage }: PersonTileProps) {
  const { t } = useTranslation('friends')
  const lists = useFriendLists(person.uid, 'open')
  const page = `/users/${person.uid}`
  const more = (lists.data?.length ?? 0) - PREVIEW

  return (
    <Card as="li" className={styles.tile}>
      <div className={styles.head}>
        <Link to={page} className={styles.person}>
          <FriendAvatar card={person} fallbackName={person.name} />
          <strong className={styles.name}>{person.name}</strong>
        </Link>
        <RelationButton person={person} known={known} size="sm" onMessage={onMessage} />
      </div>
      {lists.status === 'error' ? (
        <p className={styles.note}>{t('page.listsError')}</p>
      ) : !lists.data ? (
        <Skeleton height={44} radius="sm" />
      ) : lists.data.length === 0 ? (
        <p className={styles.note}>{t('page.noPublicLists')}</p>
      ) : (
        <ul className={styles.lists} aria-label={t('users.listsOf', { name: person.name })}>
          {lists.data.slice(0, PREVIEW).map((list) => (
            <li key={list.id}>
              <Link to={`/lists/${list.id}`} className={styles.list}>
                <span aria-hidden="true">{list.emoji}</span>
                <span className={styles.listName}>{list.name}</span>
                <span className={styles.count}>{titlesCount(list.itemCount)}</span>
              </Link>
            </li>
          ))}
          {more > 0 && (
            <li>
              <Link to={page} className={styles.list}>
                {t('users.moreLists', { count: more })}
              </Link>
            </li>
          )}
        </ul>
      )}
    </Card>
  )
}
