import { useSubscription } from '../shared/hooks/useSubscription'
import type { Friendship } from '../types/friends'
import type { ShareRole } from '../types/sharing'

/** The friendships of the signed-in user, live: who, and how close. No names or presence. */
export function useFriendships(uid: string | null) {
  return useSubscription<Friendship[]>(uid && `friendships:${uid}`, async (onData, onError) =>
    (await import('../services/friendsService')).watchFriendships(uid ?? '', onData, onError),
  )
}

/**
 * For an open list or plan that is readable only through a close friendship: false as soon as
 * that ends. The server checks a friendship when a listener opens and doesn't close it
 * afterwards, so the page has to notice by itself.
 */
export function useStillReadable(role: ShareRole | null, ownerUid: string, uid: string | null) {
  const friendships = useFriendships(role === 'friend' ? uid : null)
  if (role !== 'friend' || !friendships.data) return true
  return friendships.data.some((f) => f.uid === ownerUid && f.closeness === 'close')
}
