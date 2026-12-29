import { useEffect, useState } from 'react'
import type { LinkedTv } from '../types/tv'
import { useAuth } from './useAuth'

type State = { status: 'loading' | 'error'; tv: null } | { status: 'success'; tv: LinkedTv | null }

const LOADING: State = { status: 'loading', tv: null }

/** The TV linked to the signed-in account, live. Guests have none. */
export function useLinkedTv(): State {
  const { user } = useAuth()
  const uid = user?.uid ?? null
  const [stored, setStored] = useState<{ uid: string | null; state: State }>({
    uid: null,
    state: LOADING,
  })

  useEffect(() => {
    if (!uid) return
    let stop: (() => void) | undefined
    let cancelled = false
    const fail = () => {
      if (!cancelled) setStored({ uid, state: { status: 'error', tv: null } })
    }
    // Loaded on demand: keeps Firestore out of the title pages' chunks.
    import('../services/tvService').then(({ watchLinkedTv }) => {
      if (cancelled) return
      stop = watchLinkedTv(uid, (tv) => setStored({ uid, state: { status: 'success', tv } }), fail)
    }, fail)
    return () => {
      cancelled = true
      stop?.()
    }
  }, [uid])

  if (!uid) return { status: 'success', tv: null }
  return stored.uid === uid ? stored.state : LOADING
}
