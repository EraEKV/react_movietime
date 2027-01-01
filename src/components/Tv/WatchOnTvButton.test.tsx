import { render as renderUi, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Provider } from 'react-redux'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import type { KinopoiskSearch } from '../../hooks/useKinopoiskSearch'
import { useLinkedTv } from '../../hooks/useLinkedTv'
import { store } from '../../store/store'
import type { LibraryMedia } from '../../types/library'
import type { LinkedTv } from '../../types/tv'
import WatchOnTvButton from './WatchOnTvButton'

const { sendToTv } = vi.hoisted(() => ({ sendToTv: vi.fn(() => Promise.resolve()) }))
vi.mock('../../services/tvService', () => ({ sendToTv }))
vi.mock('../../hooks/useLinkedTv')

const render = (ui: ReactElement) => renderUi(<Provider store={store}>{ui}</Provider>)
const media = { mediaType: 'movie', tmdbId: 603, title: 'The Matrix' } as LibraryMedia
const kp = (id: number | null) => ({ find: () => Promise.resolve(id) }) as KinopoiskSearch
const linked = (tv: LinkedTv | null) =>
  vi.mocked(useLinkedTv).mockReturnValue({ status: 'success', tv })

beforeEach(() => {
  sendToTv.mockClear()
  linked({ code: 'ABCD2345', now: null, watched: null, place: null })
})

it('is hidden without a linked TV', () => {
  linked(null)
  render(<WatchOnTvButton kp={kp(301)} media={media} />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('sends the title to the TV', async () => {
  render(<WatchOnTvButton kp={kp(301)} media={media} />)
  await userEvent.click(screen.getByRole('button', { name: 'Watch on TV' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Opening on the TV')
  expect(sendToTv).toHaveBeenCalledWith('ABCD2345', {
    mediaKey: 'movie_603',
    title: 'The Matrix',
    kpId: 301,
    episode: null,
    minute: 0,
    player: 3,
    translation: null,
  })
})

it('sends nothing when the Kinopoisk id is unknown', async () => {
  render(<WatchOnTvButton kp={kp(null)} media={media} />)
  await userEvent.click(screen.getByRole('button', { name: 'Watch on TV' }))
  expect(sendToTv).not.toHaveBeenCalled()
})
