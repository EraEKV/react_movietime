import { useCallback, useState } from 'react'
import { useTimedState } from '../shared/hooks/useTimedState'
import { aboutTitle, track } from '../services/analytics'
import { useAppSelector } from '../store/hooks'
import type { LibraryMedia, LibraryStatus } from '../types/library'
import type { MediaKey, MediaType } from '../types/media'
import { searchKpApi, searchWikidata } from '../utils/kinopoisk'
import { mediaKey } from '../utils/media'
import { useLibrary, useLibraryEntry } from './useLibrary'

type Step = 'idle' | 'searching' | 'found' | 'manual'

export interface KinopoiskSearch {
  step: Step
  kpId: number | null
  /** "Watch": finds the id (see the order below) and opens the player. */
  watch: () => Promise<void>
  /**
   * The id alone, without opening the player here ("Watch on TV"). Null when nobody knows it:
   * the field for typing it in is shown then.
   */
  find: () => Promise<number | null>
  /**
   * The video is playing: a title that is new, planned or dropped becomes "watching". A
   * completed one stays completed. Returns false when the library is still loading: ask again.
   */
  markWatching: (media: LibraryMedia) => boolean
  /** For an Undo toast: what markWatching did, for a few seconds after it. */
  marked: 'added' | 'moved' | null
  undoMark: () => void
  /** An id typed in by the user: kept on their library entry. */
  submitManual: (id: number) => void
  /** "Wrong film?": asks for the id by hand. */
  correct: () => void
}

const UNDO_MS = 6000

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
  const library = useLibrary()
  const { update } = library
  const [mark, showMark, hideMark] = useTimedState<{
    key: MediaKey
    /** The status to go back to; null when the title wasn't in the library. */
    previous: LibraryStatus | null
  }>(UNDO_MS)
  const signedIn = useAppSelector((state) => state.auth.user !== null)
  // Keyed by title: the details page stays mounted when a recommendation opens another one.
  const [state, setState] = useState<{
    key: MediaKey
    step: Step
    kpId: number | null
    /** The id was typed in, so it belongs on the library entry once there is one. */
    typed?: boolean
  }>({ key, step: 'idle', kpId: null })
  const current: typeof state = state.key === key ? state : { key, step: 'idle', kpId: null }

  const found = useCallback(
    (kpId: number, typed = false) => {
      writeCache(key, kpId)
      setState({ key, step: 'found', kpId, typed })
    },
    [key],
  )

  const find = useCallback(async () => {
    const known = entry?.kpId ?? readCache()[key]
    if (known) return known

    const service = await import('../services/kinopoiskService')
    const shared = await service.getSharedKpId(key)
    if (shared) {
      writeCache(key, shared)
      return shared
    }

    const fromWikidata = await searchWikidata(mediaType, tmdbId)
    const fromApi = fromWikidata ? null : imdbId ? await searchKpApi(imdbId) : null
    const kpId = fromWikidata ?? fromApi
    if (kpId) {
      if (signedIn) service.shareKpId(key, kpId, fromWikidata ? 'wikidata' : 'api')
      writeCache(key, kpId)
      return kpId
    }

    setState({ key, step: 'manual', kpId: null })
    return null
  }, [entry?.kpId, key, mediaType, tmdbId, imdbId, signedIn])

  const watch = useCallback(async () => {
    setState({ key, step: 'searching', kpId: null })
    const kpId = await find()
    if (!kpId) return
    found(kpId)
    track('open_picker', aboutTitle(key))
  }, [key, find, found])

  const submitManual = useCallback(
    (id: number) => {
      if (entry) void update(key, { kpId: id })
      found(id, true)
    },
    [entry, key, update, found],
  )

  const correct = useCallback(() => {
    setState((prev) => ({ ...prev, key, step: 'manual' }))
  }, [key])

  function markWatching(media: LibraryMedia): boolean {
    // While the account library is loading, "not in the library" can't be told apart from
    // "not loaded yet", and adding would overwrite the entry's score and notes.
    if (library.status === 'loading') return false
    if (!entry) {
      void library.add(media, 'watching', current.typed ? { kpId: current.kpId } : {})
      showMark({ key, previous: null })
    } else if (entry.status === 'plan' || entry.status === 'dropped') {
      void update(key, { status: 'watching' })
      showMark({ key, previous: entry.status })
    }
    return true
  }

  function undoMark() {
    if (mark?.previous) void update(mark.key, { status: mark.previous })
    else if (mark) void library.remove(mark.key)
    hideMark()
  }

  return {
    step: current.step,
    kpId: current.kpId,
    watch,
    find,
    markWatching,
    marked: mark?.key === key ? (mark.previous ? 'moved' : 'added') : null,
    undoMark,
    submitManual,
    correct,
  }
}
