import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type CallSnapshot, RoomCall } from './callService'
import { cleanVoice } from './cleanVoice'

vi.mock('./cleanVoice', () => ({ cleanVoice: vi.fn() }))
const filter = vi.mocked(cleanVoice)

const mic = { enabled: true, stop: vi.fn() }
const clean = { track: { enabled: true }, stop: vi.fn() }
let snapshot: CallSnapshot
const send = vi.fn()

const newCall = (on = true) =>
  new RoomCall({
    ...{ me: 'a', send, clean: on, iceServers: () => Promise.resolve([]) },
    onChange: (next) => (snapshot = next),
  })

beforeEach(() => {
  const node = { connect: vi.fn(), disconnect: vi.fn() }
  vi.stubGlobal('MediaStream', class {})
  vi.stubGlobal(
    'AudioContext',
    class {
      createAnalyser = () => ({ fftSize: 0, getFloatTimeDomainData: vi.fn() })
      createMediaStreamSource = () => node
      close = () => Promise.resolve()
    },
  )
  const stream = { getTracks: () => [mic], getAudioTracks: () => [mic] }
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve(stream) } })
  filter.mockResolvedValue(clean as never)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('a call goes on with the plain microphone when the noise can’t be taken out', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  filter.mockRejectedValue(new Error('No AudioWorklet'))
  const call = newCall()
  await call.join()
  expect(snapshot).toMatchObject({ state: 'on', noisy: true })
  expect(send).toHaveBeenCalledWith({ type: 'voice', state: { muted: false } })
  call.leave()
})

it('says so when the filter breaks in the middle of a call', async () => {
  const call = newCall()
  await call.join()
  expect(snapshot).toMatchObject({ state: 'on', noisy: false })
  filter.mock.calls[0]?.[1]()
  expect(snapshot).toMatchObject({ state: 'on', noisy: true })
  call.leave()
})

it('is turned off and on during the call, and is not loaded for those who don’t want it', async () => {
  const call = newCall(false)
  await call.join()
  expect(filter).not.toHaveBeenCalled()
  await call.setClean(true)
  expect(filter).toHaveBeenCalledOnce()
  await call.setClean(false)
  expect(clean.stop).toHaveBeenCalledOnce()
  call.leave()
})

it('a filter that is ready only after leaving is not used', async () => {
  let ready: (voice: never) => void = () => undefined
  filter.mockReturnValue(new Promise((resolve) => (ready = resolve)))
  const call = newCall()
  const joining = call.join()
  await vi.waitFor(() => expect(filter).toHaveBeenCalled())
  call.leave()
  ready(clean as never)
  await joining
  expect(clean.stop).toHaveBeenCalledOnce()
  expect(snapshot.state).toBe('off')
  expect(mic.stop).toHaveBeenCalled()
})
