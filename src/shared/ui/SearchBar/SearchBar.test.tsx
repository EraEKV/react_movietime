import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SEARCH_PAUSE_MS } from '../../hooks/useDebouncedValue'
import SearchBar from './SearchBar'

/** How late the page's address follows a search: the router updates it in a transition. */
const URL_LAG_MS = 100
const searches: string[] = []

function Page() {
  const [query, setQuery] = useState('')
  return (
    <>
      <SearchBar
        query={query}
        onSearch={(next) => {
          searches.push(next)
          setTimeout(() => setQuery(next), URL_LAG_MS)
        }}
      />
      <button onClick={() => setQuery('from a link')}>link</button>
    </>
  )
}

const field = () => screen.getByRole('searchbox')
const type = (value: string) => fireEvent.change(field(), { target: { value } })
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe('SearchBar', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    searches.length = 0
    render(<Page />)
  })
  afterEach(() => vi.useRealTimers())

  it('searches once, after a pause', () => {
    type('d')
    wait(200)
    type('du')
    wait(200)
    type('dune')
    expect(searches).toEqual([])
    wait(1000)
    expect(searches).toEqual(['dune'])
  })

  it('never takes back what was typed, a space at the end included', () => {
    type('dark ')
    wait(SEARCH_PAUSE_MS)
    expect(searches).toEqual(['dark'])
    expect(field()).toHaveValue('dark ')
    wait(URL_LAG_MS)
    expect(field()).toHaveValue('dark ')
  })

  it('keeps letters typed while the address is catching up', () => {
    type('dark')
    wait(SEARCH_PAUSE_MS)
    type('dark kn')
    wait(URL_LAG_MS)
    expect(field()).toHaveValue('dark kn')
    wait(1000)
    expect(field()).toHaveValue('dark kn')
    expect(searches).toEqual(['dark', 'dark kn'])
  })

  it('follows a query that came from outside', () => {
    type('dune')
    wait(1000)
    fireEvent.click(screen.getByRole('button', { name: 'link' }))
    expect(field()).toHaveValue('from a link')
  })

  it('clears at once', () => {
    type('dune')
    wait(1000)
    fireEvent.click(screen.getByRole('button', { name: /clear/i }))
    expect(searches.at(-1)).toBe('')
    wait(1000)
    expect(field()).toHaveValue('')
    expect(searches).toEqual(['dune', ''])
  })
})
