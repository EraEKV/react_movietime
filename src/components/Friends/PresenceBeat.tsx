import { useEffect } from 'react'
import { useFriendships } from '../../hooks/useFriendships'
import { BEAT_MS } from '../../utils/friends'

/**
 * Tells friends "I'm online" while the app is on screen. Firestore can't notice a closed
 * connection, so the app repeats the time every two minutes and says goodbye when it is
 * hidden; friends treat an old time as offline. People without friends send nothing.
 */
export default function PresenceBeat({ uid }: { uid: string }) {
  const friendships = useFriendships(uid)
  const hasFriends = (friendships.data?.length ?? 0) > 0

  useEffect(() => {
    if (!hasFriends) return
    const tell = (active: boolean) => {
      // Offline writes would queue up and arrive later as a false "online".
      if (!navigator.onLine) return
      void import('../../services/friendsService')
        .then((service) => service.beat(uid, active))
        .catch(() => {})
    }
    const visible = () => document.visibilityState === 'visible'
    const follow = () => tell(visible())
    if (visible()) tell(true)
    const timer = setInterval(() => visible() && tell(true), BEAT_MS)
    document.addEventListener('visibilitychange', follow)
    window.addEventListener('online', follow)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', follow)
      window.removeEventListener('online', follow)
    }
  }, [uid, hasFriends])

  return null
}
