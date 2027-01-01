import { useEffect } from 'react'
import { useFriendships } from '../../hooks/useFriendships'
import { live, LIVE_ENABLED } from '../../services/liveService'

/**
 * Keeps the live connection of the signed-in user open while the app is on screen: friends see
 * them online because it is open, and offline once it closes. People without friends don't need
 * it. Draws nothing; what arrives is read with `useLivePeople`.
 */
export default function LiveConnection({ uid }: { uid: string }) {
  const friendships = useFriendships(uid)
  const friends = friendships.data
    ?.map((f) => f.uid)
    .toSorted()
    .join(',')
  const wanted = LIVE_ENABLED && Boolean(friends)

  useEffect(() => {
    if (!wanted) return
    live.start()
    return () => live.stop()
  }, [uid, wanted])

  useEffect(() => {
    if (friends !== undefined) live.friendsAre(friends)
  }, [friends])
  useEffect(() => () => live.friendsAre(null), [uid])

  return null
}
