import { useEffect, useState } from 'react'
import { loadTvIdentity, saveTvIdentity } from '../storage/tvStorage'
import type { TvNow } from '../types/tv'
import { isFresh, newTvCode } from '../utils/tv'

interface Receiver {
  code: string
  linked: boolean
  now: TvNow | null
  /** The server refused: Firestore reconnects by itself when only the network is gone. */
  failed: boolean
}

/** The TV's side: shows its code until a phone links it, then follows what the phone sends. */
export function useTvReceiver(): Receiver {
  const [identity, setIdentity] = useState(loadTvIdentity)
  const [now, setNow] = useState<TvNow | null>(null)
  const [failed, setFailed] = useState(false)
  const { code } = identity

  useEffect(() => {
    let stop: (() => void) | undefined
    let cancelled = false
    const fail = () => {
      if (!cancelled) setFailed(true)
    }
    import('../services/tvService').then(({ watchTv }) => {
      if (cancelled) return
      stop = watchTv(
        code,
        (tv) => {
          setFailed(false)
          setNow(tv?.now && isFresh(tv.now.sentAt, Date.now()) ? tv.now : null)
          if (tv)
            setIdentity((prev) => (prev.linked ? prev : saveTvIdentity({ code, linked: true })))
          // Unlinked: a new code, so the previous owner's link is worth nothing.
          else
            setIdentity((prev) =>
              prev.linked ? saveTvIdentity({ code: newTvCode(), linked: false }) : prev,
            )
        },
        fail,
      )
    }, fail)
    return () => {
      cancelled = true
      stop?.()
    }
  }, [code])

  return { ...identity, now, failed }
}
