import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import IframePlayer from './IframePlayer'

describe('IframePlayer', () => {
  it('opens the page with all the players', () => {
    render(<IframePlayer kpId={301} title="The Matrix" />)
    expect(screen.getByTitle('The Matrix')).toHaveAttribute('src', 'https://iframe.cloud/see/301')
  })

  it('lets the player run but not open tabs or navigate the app away', () => {
    render(<IframePlayer kpId={301} title="The Matrix" />)
    const sandbox = screen.getByTitle('The Matrix').getAttribute('sandbox') ?? ''
    expect(sandbox).toContain('allow-scripts')
    expect(sandbox).not.toMatch(/allow-popups|allow-top-navigation|allow-modals|allow-downloads/)
  })
})

describe('IframePlayer with one player', () => {
  const source = { url: 'https://three.test/?id=7&season=2&episode=3', reportsTime: true }
  const target = { endsAt: 100, quietAt: 200 }
  const fullscreen = (element: Element | null) => {
    Object.defineProperty(document, 'fullscreenElement', { value: element, configurable: true })
    document.dispatchEvent(new Event('fullscreenchange'))
  }
  const say = (time: number) =>
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://three.test',
        data: { event: 'timeupdate', time },
      }),
    )

  it('tells it our address, and keeps the same limits', () => {
    render(<IframePlayer kpId={301} source={source} title="The Matrix" />)
    const iframe = screen.getByTitle('The Matrix')
    expect(iframe).toHaveAttribute('src', source.url)
    expect(iframe).toHaveAttribute('referrerpolicy', 'origin')
    expect(iframe.getAttribute('sandbox')).not.toMatch(/allow-popups|allow-top-navigation/)
  })

  it('is finished when fullscreen is closed during the credits, not before', () => {
    const onSignal = vi.fn()
    render(
      <IframePlayer
        kpId={301}
        source={source}
        target={target}
        onSignal={onSignal}
        title="The Matrix"
      />,
    )
    const iframe = screen.getByTitle('The Matrix')
    say(50)
    fullscreen(iframe)
    fullscreen(null)
    expect(onSignal).not.toHaveBeenCalled()
    say(120)
    fullscreen(iframe)
    fullscreen(null)
    expect(onSignal).toHaveBeenCalledExactlyOnceWith('finished')
  })
})
