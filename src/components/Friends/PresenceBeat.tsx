import { useEffect } from 'react'
import { useFriendships } from '../../hooks/useFriendships'
import { BEAT_MS, LEAVE_MS } from '../../utils/friends'

/**
 * Tells friends "I'm online" while the app is on screen. Firestore can't notice a closed
 * connection, so the app repeats the time every few minutes and says goodbye when it has been
 * hidden for a while; friends treat an old time as offline. Every message costs several requests
 * (Firestore opens a write channel and closes it when idle), so switching tabs back and forth
 * sends nothing. People without friends send nothing at all.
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
    // What friends were last told, so that nothing is written twice.
    let here = false
    let toldAt = 0
    let leaving: ReturnType<typeof setTimeout> | undefined
    const say = (active: boolean) => {
      here = active
      toldAt = Date.now()
      tell(active)
    }
    const stay = () => {
      if (visible() && (!here || Date.now() - toldAt >= BEAT_MS)) say(true)
    }
    const follow = () => {
      clearTimeout(leaving)
      if (visible()) stay()
      else if (here) leaving = setTimeout(() => !visible() && say(false), LEAVE_MS)
    }
    const reconnect = () => {
      here = false
      stay()
    }
    stay()
    const timer = setInterval(stay, BEAT_MS)
    document.addEventListener('visibilitychange', follow)
    window.addEventListener('online', reconnect)
    return () => {
      clearInterval(timer)
      clearTimeout(leaving)
      document.removeEventListener('visibilitychange', follow)
      window.removeEventListener('online', reconnect)
    }
  }, [uid, hasFriends])

  return null
}
