import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useScrollToResults } from './useScrollToResults'

const scrollIntoView = vi.fn()

function Results() {
  const [page, setPage] = useState(1)
  const [target, request] = useScrollToResults<HTMLDivElement>(page)
  return (
    <>
      <div ref={target} tabIndex={-1} data-testid="results">
        Page {page}
      </div>
      <button
        onClick={() => {
          request(page + 1)
          setPage(page + 1)
        }}
      >
        Next
      </button>
      <button onClick={() => setPage(1)}>Back</button>
    </>
  )
}

describe('useScrollToResults', () => {
  beforeEach(() => {
    scrollIntoView.mockReset()
    Element.prototype.scrollIntoView = scrollIntoView
  })

  it('shows the start of the results once the new page is there', async () => {
    let textWhenScrolled: string | null = null
    scrollIntoView.mockImplementation(function (this: Element) {
      textWhenScrolled = this.textContent
    })
    render(<Results />)
    expect(scrollIntoView).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(scrollIntoView).toHaveBeenCalledOnce()
    expect(textWhenScrolled).toBe('Page 2')
    expect(screen.getByTestId('results')).toHaveFocus()
  })

  it('leaves the position alone when the page changes by itself', async () => {
    render(<Results />)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(scrollIntoView).toHaveBeenCalledOnce()
  })
})
