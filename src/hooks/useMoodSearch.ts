import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { isRefinement, type MoodLanguage, type Refinement } from '../../api/_lib/mood'
import { findUnseen, type MoodWish } from '../services/moodService'
import { useRequest } from '../shared/hooks/useRequest'
import { useAuth } from './useAuth'
import { useLibrary } from './useLibrary'

export const REFINE: readonly Refinement[] = ['shorter', 'newer', 'series']

/**
 * A search by mood that lives in the address (`q`, `without`, `refine`), so Back undoes a step
 * and returns to the same list. `enabled` is false for those who may not search: a guest, or
 * someone who hasn't turned the experiment on.
 */
export function useMoodSearch(enabled = true) {
  const { i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { status: auth } = useAuth()
  const library = useLibrary()
  const query = enabled ? (params.get('q') ?? '').trim() : ''
  const without = params.getAll('without')
  const chosen = params.getAll('refine').filter(isRefinement)
  const wish: MoodWish = {
    query,
    language: i18n.language as MoodLanguage,
    without,
    refine: chosen,
    exclude: [],
  }
  const key = JSON.stringify(wish)
  // The search needs the account, and what was watched is not offered: both come first.
  // A library that failed to load is no reason to refuse the search.
  const waiting = query !== '' && (auth === 'loading' || library.status === 'loading')
  const request = useRequest(query && !waiting ? key : null, (text, signal) =>
    findUnseen(JSON.parse(text) as MoodWish, library.entries, signal),
  )

  const change = (name: 'without' | 'refine', values: string[]) => {
    const next = new URLSearchParams(params)
    next.delete(name)
    for (const value of values) next.append(name, value)
    setParams(next)
  }

  return {
    query,
    wish,
    /** Another key is another search. */
    key,
    request,
    loading: waiting || request.status === 'loading',
    understood: request.status === 'success' && request.data.understood,
    chosen,
    search: (text: string) => {
      // The same words again: a new attempt, for example after an error.
      if (text === query && request.status === 'error') return request.reload()
      const next = new URLSearchParams(params)
      next.delete('without')
      next.delete('refine')
      if (text) next.set('q', text)
      else next.delete('q')
      setParams(next)
    },
    removeLabel: (label: string) => change('without', [...without, label].slice(-10)),
    toggleRefine: (name: Refinement) =>
      change(
        'refine',
        chosen.includes(name) ? chosen.filter((c) => c !== name) : [...chosen, name],
      ),
  }
}
