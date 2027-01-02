import type { RnnoiseWorkletNode } from '@sapphi-red/web-noise-suppressor'
import workletUrl from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url'
import wasmUrl from '@sapphi-red/web-noise-suppressor/rnnoise.wasm?url'
import simdUrl from '@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url'

// The microphone without what goes on around the person: keys, dishes, a fan, the street. The
// browser's own suppression only takes away an even hum; RNNoise is a small neural network that
// knows what a voice is like. It runs on this device, nothing is sent anywhere.

/** RNNoise knows only this rate; Opus works in it too. */
const RATE = 48_000
/** The call doesn't wait longer than this. */
const START_MS = 4000
const WAKE_MS = 1000

export interface CleanVoice {
  track: MediaStreamTrack
  stop: () => void
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * `onBroken`: it has stopped working later on, and the track is silent from now on. Rejects when
 * the browser can't do it.
 */
export async function cleanVoice(mic: MediaStreamTrack, onBroken: () => void): Promise<CleanVoice> {
  const context = new AudioContext({ sampleRate: RATE, latencyHint: 'interactive' })
  let node: RnnoiseWorkletNode | null = null
  let stopped = false
  function stop() {
    if (stopped) return
    stopped = true
    node?.destroy()
    void context.close().catch(() => undefined)
  }
  function broken() {
    if (stopped) return
    stop()
    onBroken()
  }

  async function start(): Promise<CleanVoice> {
    // Loaded here: in a browser without audio worklets the import itself fails, and only the
    // filter may be missing then, not the whole call.
    const { loadRnnoise, RnnoiseWorkletNode } = await import('@sapphi-red/web-noise-suppressor')
    const [wasmBinary] = await Promise.all([
      loadRnnoise({ url: wasmUrl, simdUrl }),
      context.audioWorklet.addModule(workletUrl),
    ])
    // A file that is gone after a deploy comes as a page, and the filter would only be silent.
    if (!WebAssembly.validate(wasmBinary)) throw new Error('Not the noise filter')
    await context.resume()
    if (stopped) throw new Error('Too late')
    node = new RnnoiseWorkletNode(context, { maxChannels: 1, wasmBinary })
    // One channel all the way: a silent second one would be mixed in and take half of the volume.
    node.channelCount = 1
    node.channelCountMode = 'explicit'
    node.onprocessorerror = broken
    const out = new MediaStreamAudioDestinationNode(context, { channelCount: 1 })
    context
      .createMediaStreamSource(new MediaStream([mic]))
      .connect(node)
      .connect(out)
    // Safari stops the sound of a page for a phone call or another device.
    context.onstatechange = () => {
      if (stopped || context.state === 'running') return
      void context.resume().catch(() => undefined)
      void wait(WAKE_MS).then(() => context.state !== 'running' && broken())
    }
    const [track] = out.stream.getAudioTracks()
    if (!track) throw new Error('No sound')
    return { track, stop }
  }

  try {
    const late = wait(START_MS).then(() => Promise.reject(new Error('Too slow')))
    return await Promise.race([start(), late])
  } catch (error) {
    stop()
    throw error
  }
}
