import { useEffect, useState } from 'react'

/** So far the pointer has to go for one step; less is a shaking hand or the start of a press. */
const STEP_PX = 50
/** A held arrow moves the pointer without a pause: one block at a time all the same. */
const STEP_MS = 220
/** After a pause the next move starts from nothing. */
const IDLE_MS = 300

export interface PointerReport {
  /** The browser can hand all the movement to the page, also at the edge of the screen. */
  lock: 'no' | 'off' | 'on' | 'refused'
  keys: string[]
  moves: number
  steps: number
  wheels: number
  clicks: number
}

const START: PointerReport = {
  ...{ lock: 'off', keys: [], moves: 0, steps: 0, wheels: 0, clicks: 0 },
}

/** In the player the pointer is needed as it is. */
const playing = () => document.querySelector('iframe') !== null

/**
 * An experiment for browsers that keep the remote's arrows and move a pointer with them: the
 * page turns the movement back into arrows, and a press anywhere into OK on what has the focus.
 * What has come from the remote is reported, to see what a given TV really sends.
 */
export function usePointerSteps(): PointerReport {
  const [report, setReport] = useState<PointerReport>(() => ({
    ...START,
    lock: 'requestPointerLock' in document.documentElement ? 'off' : 'no',
  }))

  useEffect(() => {
    let x = 0
    let y = 0
    let movedAt = 0
    let steppedAt = 0
    const count = (name: 'moves' | 'steps' | 'wheels' | 'clicks') =>
      setReport((before) => ({ ...before, [name]: before[name] + 1 }))

    function step(key: string) {
      const now = performance.now()
      x = 0
      y = 0
      if (now - steppedAt < STEP_MS) return
      steppedAt = now
      const focused = document.activeElement
      const target =
        focused && focused !== document.body ? focused : document.querySelector('[data-row]')
      target?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      count('steps')
    }

    function handleMove(event: MouseEvent) {
      count('moves')
      if (playing()) return
      const now = performance.now()
      if (now - movedAt > IDLE_MS) {
        x = 0
        y = 0
      }
      movedAt = now
      x += event.movementX
      y += event.movementY
      if (Math.max(Math.abs(x), Math.abs(y)) < STEP_PX) return
      if (Math.abs(x) > Math.abs(y)) step(x > 0 ? 'ArrowRight' : 'ArrowLeft')
      else step(y > 0 ? 'ArrowDown' : 'ArrowUp')
    }

    // At the edge of the screen some browsers scroll instead of moving the pointer.
    function handleWheel(event: WheelEvent) {
      count('wheels')
      if (!playing() && event.deltaY !== 0) step(event.deltaY > 0 ? 'ArrowDown' : 'ArrowUp')
    }

    function handleClick(event: MouseEvent) {
      // Our own click below, or Enter on a button.
      if (!event.isTrusted || event.detail === 0) return
      count('clicks')
      if (playing()) return
      // Browsers allow this only in answer to a press.
      if (!document.pointerLockElement && 'requestPointerLock' in document.documentElement) {
        const asked = document.documentElement.requestPointerLock() as Promise<void> | undefined
        asked?.catch(() => setReport((before) => ({ ...before, lock: 'refused' })))
      }
      const focused = document.activeElement
      if (!(focused instanceof HTMLElement) || focused === document.body) return
      event.preventDefault()
      event.stopPropagation()
      focused.click()
    }

    const handleKey = (event: KeyboardEvent) => {
      if (!event.isTrusted) return
      const name = `${event.key || '?'} ${event.keyCode}`
      setReport((before) => ({ ...before, keys: [name, ...before.keys].slice(0, 5) }))
    }
    const handleLock = () =>
      setReport((before) => ({ ...before, lock: document.pointerLockElement ? 'on' : 'off' }))

    // The player has opened: the pointer goes back to the person.
    const watch = new MutationObserver(() => {
      if (playing() && document.pointerLockElement) document.exitPointerLock()
    })
    watch.observe(document.body, { childList: true, subtree: true })

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('wheel', handleWheel, { passive: true })
    window.addEventListener('click', handleClick, true)
    window.addEventListener('keydown', handleKey, true)
    document.addEventListener('pointerlockchange', handleLock)
    return () => {
      watch.disconnect()
      if (document.pointerLockElement) document.exitPointerLock()
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('wheel', handleWheel)
      window.removeEventListener('click', handleClick, true)
      window.removeEventListener('keydown', handleKey, true)
      document.removeEventListener('pointerlockchange', handleLock)
    }
  }, [])
  return report
}
