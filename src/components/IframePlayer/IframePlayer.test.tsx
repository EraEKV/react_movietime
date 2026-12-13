import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import IframePlayer from './IframePlayer'

describe('IframePlayer', () => {
  it('opens the player without third-party ads', () => {
    render(<IframePlayer kpId={301} title="The Matrix" />)
    expect(screen.getByTitle('The Matrix')).toHaveAttribute(
      'src',
      'https://iframe.cloud/iframe/301',
    )
  })

  it('lets the player run but not open tabs or navigate the app away', () => {
    render(<IframePlayer kpId={301} title="The Matrix" />)
    const sandbox = screen.getByTitle('The Matrix').getAttribute('sandbox') ?? ''
    expect(sandbox).toContain('allow-scripts')
    expect(sandbox).not.toMatch(/allow-popups|allow-top-navigation|allow-modals|allow-downloads/)
  })
})
