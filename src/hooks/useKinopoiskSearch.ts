import { useCallback, useState } from 'react'
import { useAppSelector } from '../store/hooks'
import type { MediaKey, MediaType } from '../types/media'
import { searchKpApi, searchWikidata } from '../utils/kinopoisk'
import { mediaKey } from '../utils/media'
import { useLibrary, useLibraryEntry } from './useLibrary'

type Step = 'idle' | 'searching' | 'found' | 'manual'

export interface KinopoiskSearch {
  step: Step
  kpId: number | null
  /** Finds the id (see the order below) and opens the player. */
  search: () => Promise<void>
  /** An id typed in by the user: kept on their library entry. */
  submitManual: (id: number) => void
  /** "Wrong film?": asks for the id by hand. */
  correct: () => void
}

/** This device's copy of every id seen, so a title opens instantly the next time. */
const CACHE_KEY = 'movietime.kpIds.v1'

function readCache(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
  } catch {
    return {}
  }
}

function writeCache(key: MediaKey, kpId: number) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), [key]: kpId }))
  } catch {
    // Storage full or disabled: the id is simply looked up again next time.
  }
}

/**
 * The Kinopoisk id for the player. Looked up in this order, cheapest first:
 * the user's own choice on their library entry → this device's cache → the id shared by
 * other users in Firestore → Wikidata → the Kinopoisk API (by IMDb id) → typed in by hand.
 * Ids found automatically are shared (signed-in users only), so the APIs are asked once.
 */
export function useKinopoiskSearch(
  mediaType: MediaType,
  tmdbId: number,
  imdbId?: string | null,
): KinopoiskSearch {
  const key = mediaKey(mediaType, tmdbId)
  const entry = useLibraryEntry(key)
  const { update } = useLibrary()
  const signedIn = useAppSelector((state) => state.auth.user !== null)
  // Keyed by title: the details page stays mounted when a recommendation opens another one.
  const [state, setState] = useState<{ key: MediaKey; step: Step; kpId: number | null }>({
    key,
    step: 'idle',
    kpId: null,
  })
  const current = state.key === key ? state : { key, step: 'idle' as const, kpId: null }

  const found = useCallback(
    (kpId: number) => {
      writeCache(key, kpId)
      setState({ key, step: 'found', kpId })
    },
    [key],
  )

  const search = useCallback(async () => {
    const known = entry?.kpId ?? readCache()[key]
    if (known) {
      found(known)
      return
    }
    setState({ key, step: 'searching', kpId: null })

    const service = await import('../services/kinopoiskService')
    const shared = await service.getSharedKpId(key)
    if (shared) {
      found(shared)
      return
    }

    const fromWikidata = await searchWikidata(mediaType, tmdbId)
    const fromApi = fromWikidata ? null : imdbId ? await searchKpApi(imdbId) : null
    const kpId = fromWikidata ?? fromApi
    if (kpId) {
      if (signedIn) service.shareKpId(key, kpId, fromWikidata ? 'wikidata' : 'api')
      found(kpId)
      return
    }

    setState({ key, step: 'manual', kpId: null })
  }, [entry?.kpId, key, mediaType, tmdbId, imdbId, signedIn, found])

  const submitManual = useCallback(
    (id: number) => {
      if (entry) void update(key, { kpId: id })
      found(id)
    },
    [entry, key, update, found],
  )

  const correct = useCallback(() => {
    setState((prev) => ({ ...prev, key, step: 'manual' }))
  }, [key])

  return { step: current.step, kpId: current.kpId, search, submitManual, correct }
}
