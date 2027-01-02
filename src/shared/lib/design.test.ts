import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DESIGN_KEY, isNewDesign, setNewDesign, watchDesign } from './design'

const script = [...readFileSync('index.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1] ?? '')
  .find((text) => text.includes(DESIGN_KEY))

/** Runs the script of index.html the way a page load does. */
function load(search = '') {
  delete document.documentElement.dataset.design
  window.history.replaceState(null, '', `/${search}`)
  new Function(script ?? 'throw new Error("no design script in index.html")')()
}

afterEach(() => {
  setNewDesign(false)
  window.history.replaceState(null, '', '/')
})

describe('the design switch', () => {
  it('is off by default', () => {
    load()
    expect(isNewDesign()).toBe(false)
  })

  it('is turned on by the address, remembered, and turned off the same way', () => {
    load('?design=2')
    expect(isNewDesign()).toBe(true)
    load()
    expect(isNewDesign()).toBe(true)
    load('?design=1')
    expect(isNewDesign()).toBe(false)
    load()
    expect(isNewDesign()).toBe(false)
  })

  it('tells the listeners', () => {
    const listener = vi.fn()
    const stop = watchDesign(listener)
    setNewDesign(true)
    stop()
    setNewDesign(false)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
