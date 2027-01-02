import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { usePointerSteps } from './usePointerSteps'

const keys: string[] = []
function Page() {
  const { steps } = usePointerSteps()
  return (
    <div data-row onKeyDown={(event) => keys.push(event.key)}>
      <button type="button" autoFocus>
        Episode
      </button>
      <p>steps {steps}</p>
    </div>
  )
}
/** jsdom knows no movementX. */
const move = (x: number, y: number) => {
  const event = new MouseEvent('mousemove', { bubbles: true })
  Object.defineProperties(event, { movementX: { value: x }, movementY: { value: y } })
  fireEvent(window, event)
}

beforeEach(() => {
  keys.length = 0
  vi.useFakeTimers()
  vi.advanceTimersByTime(1000)
})
afterEach(() => vi.useRealTimers())

it('turns a way of the pointer into one arrow, in the direction it went', () => {
  render(<Page />)
  move(20, 2)
  expect(keys).toEqual([])
  move(40, 2)
  expect(keys).toEqual(['ArrowRight'])
  // A held arrow: the next block only after a moment.
  move(80, 0)
  expect(keys).toHaveLength(1)
  vi.advanceTimersByTime(250)
  move(0, -60)
  expect(keys).toEqual(['ArrowRight', 'ArrowUp'])
  expect(screen.getByText('steps 2')).toBeInTheDocument()
})
