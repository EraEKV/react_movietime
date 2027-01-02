import type { RoomClientMessage, RoomView } from '../../api/_lib/room'
import { type CleanVoice, cleanVoice } from './cleanVoice'

// The voice call of a room. The browsers talk to each other directly (WebRTC), everybody with
// everybody; the room only passes on how to connect, and Cloudflare's relay (TURN) helps when two
// networks don't let each other in. Loaded when somebody presses "Join": the browser encodes the
// voice itself, outside of our JavaScript.

/** Clear speech; much less starts to be heard, more is wasted. */
const VOICE_BITS = 32_000
/** Louder than this is talking (0..1). */
const TALKING = 0.02
const LEVELS_MS = 250
/** One syllable keeps the mark for a moment, so it doesn't blink. */
const TALKING_MS = 700

export type CallState = 'off' | 'connecting' | 'on' | 'denied' | 'no-mic' | 'failed'

export interface CallSnapshot {
  state: CallState
  muted: boolean
  /** Taking the noise out doesn't work here; the call goes on with the plain microphone. */
  noisy: boolean
  /** Who is talking now, me included. */
  talking: readonly string[]
  /** In the call, but their browser and this one can't reach each other. */
  unreachable: readonly string[]
}

export const NO_CALL: CallSnapshot = {
  ...{ state: 'off', muted: false, noisy: false, talking: [], unreachable: [] },
}

type Signal =
  | { description: RTCSessionDescriptionInit }
  | { candidate: RTCIceCandidateInit }
  /** Only one side of a pair offers; the other one asks it to do so again. */
  | { again: true }

interface Peer {
  connection: RTCPeerConnection
  /** Null until the two have agreed on a line for the sound. */
  sender: RTCRtpSender | null
  audio: HTMLAudioElement
  /** Candidates that came before the description they belong to. */
  early: RTCIceCandidateInit[]
  talkedAt: number
}

export interface CallDeps {
  me: string
  send: (message: RoomClientMessage) => void
  iceServers: () => Promise<RTCIceServer[]>
  /** Whether to take the noise out of the microphone, as chosen before the call. */
  clean: boolean
  onChange: (snapshot: CallSnapshot) => void
}

/**
 * Opus for speech: one channel, a repair for lost packets, and next to nothing sent in silence.
 * The browsers read these wishes from the session's description.
 */
export function speechOnly(sdp: string): string {
  const opus = /a=rtpmap:(\d+) opus\/48000/i.exec(sdp)?.[1]
  if (!opus) return sdp
  const wishes = `stereo=0;useinbandfec=1;usedtx=1;maxaveragebitrate=${VOICE_BITS}`
  const line = new RegExp(`(a=fmtp:${opus} )([^\\r\\n]*)`)
  if (!line.test(sdp)) {
    return sdp.replace(
      new RegExp(`(a=rtpmap:${opus} [^\\r\\n]*)`),
      `$1\r\na=fmtp:${opus} ${wishes}`,
    )
  }
  return sdp.replace(line, (_all, start: string, old: string) => {
    const kept = old
      .split(';')
      .filter((part) => !/^(stereo|useinbandfec|usedtx|maxaveragebitrate)=/.test(part.trim()))
    return start + [...kept, wishes].join(';')
  })
}

const isSignal = (data: unknown): data is Signal => typeof data === 'object' && data !== null

export class RoomCall {
  private readonly deps: CallDeps
  private snapshot = NO_CALL
  private mic: MediaStream | null = null
  private wantsClean: boolean
  private clean: CleanVoice | null = null
  /** Grows with every change, so a filter that starts too late is not used. */
  private cleanTurn = 0
  private servers: RTCIceServer[] = []
  private readonly peers = new Map<string, Peer>()
  private others: string[] = []
  /** Whose microphone is off: not played even if their browser goes on sending. */
  private silent: string[] = []
  private levels: ReturnType<typeof setInterval> | undefined
  private context: AudioContext | null = null
  private meter: AnalyserNode | null = null
  /** What the meter listens to: the voice the others get, so noise doesn't count as talking. */
  private heard: MediaStreamAudioSourceNode | null = null
  private talkedAt = 0

  constructor(deps: CallDeps) {
    this.deps = deps
    this.wantsClean = deps.clean
  }

  private show(changes: Partial<CallSnapshot>) {
    this.snapshot = { ...this.snapshot, ...changes }
    this.deps.onChange(this.snapshot)
  }

  async join(): Promise<void> {
    if (this.snapshot.state === 'connecting' || this.snapshot.state === 'on') return
    this.show({ ...NO_CALL, state: 'connecting' })
    try {
      const [mic, servers] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        }),
        this.deps.iceServers(),
      ])
      // Left while the browser was asking for the microphone.
      if (!this.isConnecting()) return mic.getTracks().forEach((t) => t.stop())
      this.mic = mic
      this.servers = servers
    } catch (error) {
      const name = error instanceof DOMException ? error.name : ''
      const state =
        name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' ? 'no-mic' : 'failed'
      return this.show({ state })
    }
    if (this.wantsClean) await this.startCleaning()
    if (!this.isConnecting()) return
    this.measure()
    this.show({ state: 'on' })
    this.announce()
    this.meet()
  }

  leave() {
    if (this.snapshot.state === 'on') this.deps.send({ type: 'voice', state: null })
    this.hangUp()
    this.show(NO_CALL)
  }

  private hangUp() {
    clearInterval(this.levels)
    for (const uid of [...this.peers.keys()]) this.part(uid)
    this.cleanTurn++
    this.clean?.stop()
    this.clean = null
    this.mic?.getTracks().forEach((track) => track.stop())
    this.mic = null
    this.meter = null
    this.heard = null
    void this.context?.close()
    this.context = null
  }

  setMuted(muted: boolean) {
    const track = this.mic?.getAudioTracks()[0]
    if (!track) return
    track.enabled = !muted
    this.show({ muted })
    void this.sendVoice()
    this.announce()
  }

  /** Takes the noise out of the microphone or leaves it as it is, also in the middle of a call. */
  async setClean(on: boolean): Promise<void> {
    this.wantsClean = on
    const old = this.clean
    if (on) await this.startCleaning()
    else {
      this.cleanTurn++
      this.clean = null
      this.show({ noisy: false })
    }
    await this.sendVoice()
    // Only now: nobody hears a gap.
    if (!on) old?.stop()
  }

  private async startCleaning() {
    const mic = this.mic?.getAudioTracks()[0]
    if (!mic || this.clean) return
    const turn = ++this.cleanTurn
    try {
      const clean = await cleanVoice(mic, () => {
        if (this.clean !== clean) return
        this.clean = null
        this.show({ noisy: true })
        void this.sendVoice()
      })
      if (turn !== this.cleanTurn) return clean.stop()
      this.clean = clean
      this.show({ noisy: false })
    } catch (error) {
      console.warn('Could not take the noise out', error)
      if (turn === this.cleanTurn) this.show({ noisy: true })
    }
  }

  /** Gives everybody the voice as it is now. Without a track not even silence is sent. */
  private async sendVoice() {
    this.listen()
    const voice = this.voice()
    await Promise.all([...this.peers.values()].map(({ sender }) => sender?.replaceTrack(voice)))
  }

  private isConnecting = () => this.snapshot.state === 'connecting'
  private voice = () => (this.snapshot.muted ? null : (this.track() ?? null))
  private track = () => this.clean?.track ?? this.mic?.getAudioTracks()[0]
  private announce() {
    this.deps.send({ type: 'voice', state: { muted: this.snapshot.muted } })
  }

  /** The room has changed: somebody has joined the call or left it. */
  update(room: RoomView) {
    this.others = room.people
      .filter((person) => person.uid !== this.deps.me && person.voice)
      .map((person) => person.uid)
    this.silent = room.people.filter(({ voice }) => voice?.muted).map(({ uid }) => uid)
    for (const [uid, { audio }] of this.peers) audio.muted = this.silent.includes(uid)
    const { state } = this.snapshot
    if (state !== 'on' && state !== 'connecting') return
    // The one who runs the room has turned the call off, or closed it for this person.
    const me = room.people.find((person) => person.uid === this.deps.me)
    if (!room.voice || me?.noVoice) return this.leave()
    if (state !== 'on') return
    for (const uid of [...this.peers.keys()]) if (!this.others.includes(uid)) this.part(uid)
    this.meet()
  }

  /** After a lost connection the room has forgotten that we are in the call. */
  returned() {
    if (this.snapshot.state !== 'on') return
    for (const uid of [...this.peers.keys()]) this.part(uid)
    this.announce()
  }

  /** In every pair the one whose id is smaller calls, so that both never call at once. */
  private meet() {
    for (const uid of this.others) {
      if (!this.peers.has(uid) && this.deps.me < uid) void this.offer(uid)
    }
  }

  private signal(to: string, data: Signal) {
    this.deps.send({ type: 'signal', to, data })
  }

  private peer(uid: string): Peer {
    const known = this.peers.get(uid)
    if (known) return known
    const connection = new RTCPeerConnection({ iceServers: this.servers })
    const peer: Peer = { connection, sender: null, audio: new Audio(), early: [], talkedAt: 0 }
    peer.audio.muted = this.silent.includes(uid)
    this.peers.set(uid, peer)

    connection.onicecandidate = ({ candidate }) => {
      if (candidate) this.signal(uid, { candidate: candidate.toJSON() })
    }
    connection.ontrack = ({ track }) => {
      peer.audio.srcObject = new MediaStream([track])
      // Allowed: joining the call was a tap.
      void peer.audio.play().catch(() => undefined)
    }
    connection.onconnectionstatechange = () => {
      const { connectionState } = connection
      const { unreachable } = this.snapshot
      if (connectionState === 'connected') {
        this.show({ unreachable: unreachable.filter((other) => other !== uid) })
      } else if (connectionState === 'failed') {
        this.show({ unreachable: [...new Set([...unreachable, uid])] })
        if (this.deps.me < uid) void this.offer(uid, true)
        else this.signal(uid, { again: true })
      }
    }
    return peer
  }

  private part(uid: string) {
    const peer = this.peers.get(uid)
    if (!peer) return
    this.peers.delete(uid)
    peer.connection.onconnectionstatechange = null
    peer.connection.close()
    peer.audio.srcObject = null
    this.show({ unreachable: this.snapshot.unreachable.filter((other) => other !== uid) })
  }

  private async describe(uid: string, peer: Peer, description: RTCSessionDescriptionInit) {
    const wanted = { type: description.type, sdp: speechOnly(description.sdp ?? '') }
    await peer.connection.setLocalDescription(wanted)
    this.signal(uid, { description: wanted })
  }

  private async offer(uid: string, restart = false) {
    const peer = this.peer(uid)
    try {
      if (!peer.sender) {
        peer.sender = peer.connection.addTransceiver('audio', { direction: 'sendrecv' }).sender
        await peer.sender.replaceTrack(this.voice())
      }
      await this.describe(uid, peer, await peer.connection.createOffer({ iceRestart: restart }))
    } catch (error) {
      console.warn('Could not call', error)
    }
  }

  async receive(from: string, data: unknown): Promise<void> {
    if (this.snapshot.state !== 'on' || !isSignal(data)) return
    try {
      if ('again' in data) return await this.offer(from, true)
      if ('candidate' in data) {
        const peer = this.peer(from)
        if (!peer.connection.remoteDescription) return void peer.early.push(data.candidate)
        return await peer.connection.addIceCandidate(data.candidate)
      }
      if (!('description' in data)) return
      // A new call of somebody who has come back: the old connection leads nowhere.
      const old = this.peers.get(from)
      const fresh = data.description.type === 'offer'
      if (fresh && old?.connection.connectionState === 'closed') this.part(from)
      const peer = this.peer(from)
      const { connection } = peer
      await connection.setRemoteDescription(data.description)
      for (const candidate of peer.early.splice(0)) await connection.addIceCandidate(candidate)
      if (!fresh) return
      // The offer's own line for the sound is used: both directions in one.
      const [transceiver] = connection.getTransceivers()
      if (transceiver) {
        transceiver.direction = 'sendrecv'
        peer.sender = transceiver.sender
        await peer.sender.replaceTrack(this.voice())
      }
      await this.describe(from, peer, await connection.createAnswer())
    } catch (error) {
      console.warn('Could not connect the call', error)
    }
  }

  private listen() {
    const track = this.track()
    if (!this.context || !this.meter || !track) return
    this.heard?.disconnect()
    this.heard = this.context.createMediaStreamSource(new MediaStream([track]))
    this.heard.connect(this.meter)
  }

  /** Who is talking: my own level from the microphone, the others' from what arrives. */
  private measure() {
    if (!this.mic) return
    this.context = new AudioContext()
    this.meter = this.context.createAnalyser()
    this.meter.fftSize = 512
    this.listen()
    const samples = new Float32Array(this.meter.fftSize)
    this.levels = setInterval(() => {
      const now = Date.now()
      this.meter?.getFloatTimeDomainData(samples)
      const level = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / 512)
      if (level > TALKING && !this.snapshot.muted) this.talkedAt = now
      const talking = now - this.talkedAt < TALKING_MS ? [this.deps.me] : []
      for (const [uid, peer] of this.peers) {
        const heard = peer.connection
          .getReceivers()
          .some((receiver) =>
            receiver
              .getSynchronizationSources()
              .some(
                (source) => now - source.timestamp < 1000 && (source.audioLevel ?? 0) > TALKING,
              ),
          )
        if (heard) peer.talkedAt = now
        if (now - peer.talkedAt < TALKING_MS) talking.push(uid)
      }
      if (talking.join() !== this.snapshot.talking.join()) this.show({ talking })
    }, LEVELS_MS)
  }
}
