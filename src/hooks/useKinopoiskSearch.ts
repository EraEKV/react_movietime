import { useCallback, useState } from 'react'
import { searchWikidata, searchKpApi } from '../utils/kinopoisk'

type Step = 'idle' | 'searching' | 'found' | 'manual'

interface KinopoiskSearch {
  step: Step
  kpId: number | null
  search: () => void
  submitManual: (id: number) => void
}

const CACHE_KEY = 'kp_id_cache'

function readCache(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
  } catch {
    return {}
  }
}

function writeCache(tmdbId: number, kpId: number) {
  const cache = readCache()
  cache[tmdbId] = kpId
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
}

export function useKinopoiskSearch(tmdbId: number, imdbId?: string | null): KinopoiskSearch {
  const cached = readCache()[tmdbId] ?? null
  const [step, setStep] = useState<Step>(cached ? 'found' : 'idle')
  const [kpId, setKpId] = useState<number | null>(cached)

  const search = useCallback(async () => {
    setStep('searching')

    const wdId = await searchWikidata(tmdbId)
    if (wdId) {
      writeCache(tmdbId, wdId)
      setKpId(wdId)
      setStep('found')
      return
    }

    if (imdbId) {
      const apiId = await searchKpApi(imdbId)
      if (apiId) {
        writeCache(tmdbId, apiId)
        setKpId(apiId)
        setStep('found')
        return
      }
    }

    setStep('manual')
  }, [tmdbId, imdbId])

  const submitManual = useCallback((id: number) => {
    writeCache(tmdbId, id)
    setKpId(id)
    setStep('found')
  }, [tmdbId])

  return { step, kpId, search, submitManual }
}
