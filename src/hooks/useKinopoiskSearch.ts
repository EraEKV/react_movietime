import { useCallback, useState } from 'react'
import { searchWikidata, searchKpApi } from '../utils/kinopoisk'

type Step = 'idle' | 'searching' | 'found' | 'manual'

interface KinopoiskSearch {
  step: Step
  kpId: number | null
  search: () => void
  submitManual: (id: number) => void
}

export function useKinopoiskSearch(tmdbId: number, imdbId?: string | null): KinopoiskSearch {
  const [step, setStep] = useState<Step>('idle')
  const [kpId, setKpId] = useState<number | null>(null)

  const search = useCallback(async () => {
    setStep('searching')

    const wdId = await searchWikidata(tmdbId)
    if (wdId) {
      setKpId(wdId)
      setStep('found')
      return
    }

    if (imdbId) {
      const apiId = await searchKpApi(imdbId)
      if (apiId) {
        setKpId(apiId)
        setStep('found')
        return
      }
    }

    setStep('manual')
  }, [tmdbId, imdbId])

  const submitManual = useCallback((id: number) => {
    setKpId(id)
    setStep('found')
  }, [])

  return { step, kpId, search, submitManual }
}
