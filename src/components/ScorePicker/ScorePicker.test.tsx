import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ScorePicker from './ScorePicker'

const onChange = vi.fn()

/** The row of stars, 200px wide: one point of the score is 20px. */
function setup(value: number | null = null) {
  render(<ScorePicker value={value} onChange={onChange} />)
  const stars = screen.getByRole('slider')
  stars.getBoundingClientRect = () => ({ left: 0, width: 200 }) as DOMRect
  return stars
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  onChange.mockReset()
})

describe('ScorePicker', () => {
  it('sets the score with one click', () => {
    const stars = setup()
    fireEvent.pointerDown(stars, { clientX: 135, button: 0 })
    fireEvent.pointerUp(stars, { clientX: 135, button: 0 })
    expect(onChange).toHaveBeenCalledExactlyOnceWith(7)
    expect(stars).toHaveAttribute('aria-valuenow', '7')
  })

  it('sets half a point on the left half of a star', () => {
    const stars = setup()
    fireEvent.pointerDown(stars, { clientX: 185, button: 0 })
    fireEvent.pointerUp(stars, { clientX: 185, button: 0 })
    expect(onChange).toHaveBeenCalledExactlyOnceWith(9.5)
    expect(stars).toHaveAttribute('aria-valuetext', '9.5, Excellent')
  })

  it('never goes below one point', () => {
    const stars = setup()
    fireEvent.pointerDown(stars, { clientX: 5, button: 0 })
    fireEvent.pointerUp(stars, { clientX: 5, button: 0 })
    expect(onChange).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('saves nothing when the touch turns into a scroll', () => {
    const stars = setup(4)
    fireEvent.pointerDown(stars, { clientX: 195, button: 0 })
    expect(stars).toHaveAttribute('aria-valuenow', '10')
    fireEvent.pointerCancel(stars)
    expect(onChange).not.toHaveBeenCalled()
    expect(stars).toHaveAttribute('aria-valuenow', '4')
  })

  it('saves only the score the arrow keys stop at', () => {
    const stars = setup(5)
    fireEvent.keyDown(stars, { key: 'ArrowRight' })
    fireEvent.keyDown(stars, { key: 'ArrowRight' })
    expect(onChange).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(700))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(6)
  })

  it('clears the score', () => {
    setup(8)
    fireEvent.click(screen.getByRole('button'))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null)
  })
})
