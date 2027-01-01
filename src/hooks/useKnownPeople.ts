import { useMemo } from 'react'
import type { Known } from '../components/Users/RelationButton'
import { useFriendRequests, useMe } from './useFriends'
import { useFriendships } from './useFriendships'

/** My friendships and requests, to tell what each person on the Users page is to me. */
export function useKnownPeople(): Known | null {
  const me = useMe()
  const friendships = useFriendships(me?.uid ?? null).data
  const { incoming, outgoing, loading } = useFriendRequests()
  return useMemo(
    () => (friendships && !loading ? { friendships, incoming, outgoing } : null),
    [friendships, loading, incoming, outgoing],
  )
}
