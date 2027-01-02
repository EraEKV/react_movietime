import { beforeEach, describe, expect, it } from 'vitest'
import { type RoomClientMessage, type RoomPhase, timeAt } from '../../api/_lib/room'
import { DRIFT_S, type PlayerView, RoomSync } from './roomSync'

/** A player that behaves like the real one: adverts first, then answers commands and plays. */
class FakePlayer {
  time = 0
  playing = false
  loading = false
  /** Stands although it says it plays; only a pause gets it out of that. */
  frozen = false
  /** When the adverts are over; null before anybody has pressed play. */
  filmAt: number | null = null
  adverts = 0
  blocked = false
  /** One more advert shortly after the next start, as the real one does after a pause. */
  again = 0
  private breakAt: number | null = null
  readonly length = 3600
  seekAt: { to: number; at: number } | null = null
  commands: string[] = []
  sync!: RoomSync

  command(message: { api: string; value?: number }) {
    this.commands.push(message.api)
    if (message.api === 'play' && !this.blocked) this.play()
    if (message.api === 'pause') this.pause()
    if (message.api === 'seek') this.seekAt = { to: message.value ?? 0, at: clock + 500 }
    if (message.api === 'duration') this.sync.event('duration', this.length)
  }
  play() {
    if (this.filmAt === null) {
      this.filmAt = clock + this.adverts
      this.sync.event('play', this.time)
      return this.sync.event('pause', this.time)
    }
    if (this.playing || clock < this.filmAt) return
    this.playing = true
    this.sync.event('play', this.time)
    if (this.again) this.breakAt = clock + 400
  }
  pause() {
    if (!this.playing) return
    this.playing = false
    this.frozen = false
    this.sync.event('pause', this.time)
  }
  /** What a person does on the player's own bar. */
  seek(to: number) {
    this.time = to
    this.sync.event('seek', to)
  }
  pass(ms: number) {
    if (this.filmAt !== null && clock >= this.filmAt && !this.playing && !this.started) {
      this.started = true
      this.playing = true
      this.sync.event('play', this.time)
    }
    if (this.breakAt && clock >= this.breakAt) {
      this.breakAt = null
      this.pause()
      this.filmAt = clock + this.again
      this.again = 0
      this.started = false
    }
    if (this.seekAt && clock >= this.seekAt.at) {
      this.time = this.seekAt.to
      this.seekAt = null
      this.sync.event('seek', this.time)
    }
    if (this.playing && !this.loading && !this.frozen && !this.seekAt) {
      this.time += ms / 1000
      this.sync.event('timeupdate', this.time)
    }
  }
  private started = false
}

let clock: number
let player: FakePlayer
let sent: RoomClientMessage[]
let views: PlayerView[]
let refused: number
let sync: RoomSync
let seq: number

function pass(ms: number) {
  for (let left = ms; left > 0; left -= 100) {
    clock += 100
    player.pass(100)
    sync.tick()
  }
}
let room: Parameters<RoomSync['update']>[0]
function roomIs(phase: RoomPhase, at: number, { control = true, since = clock } = {}) {
  room = { take: 1, control, play: { phase, at, since, seq: ++seq } }
  sync.update(room)
}
/** How far this player is from the others. */
const off = () => Math.abs(player.time - timeAt(room!.play, clock))
const last = () => sent.at(-1)

beforeEach(() => {
  clock = 1_000_000
  seq = 0
  sent = []
  views = []
  refused = 0
  player = new FakePlayer()
  sync = new RoomSync({
    command: (message) => player.command(message),
    send: (message) => sent.push(message),
    now: () => clock,
    clock: () => clock,
    onView: (view) => views.push(view),
    onRefused: () => refused++,
  })
  player.sync = sync
})

/** Ready and watching together with the room. */
function watching(at = 0, options = {}) {
  roomIs('waiting', at, options)
  pass(3000)
  roomIs('playing', at, options)
  pass(5000)
  sent.length = 0
  player.commands.length = 0
}

describe('before the start', () => {
  it('is ready only when the film moves, and then stands at the place to start from', () => {
    player.adverts = 20_000
    roomIs('waiting', 0)
    pass(19_000)
    expect(sent).toEqual([])
    pass(4000)
    expect(sent[0]).toMatchObject({ type: 'status', take: 1, status: 'ready' })
    expect(player.playing).toBe(false)
    expect(player.time).toBeLessThanOrEqual(0.5)
    // The pause and the seek were ours: nobody else hears of them.
    expect(sent.every((message) => message.type === 'status')).toBe(true)
  })

  it('asks for a tap when the browser doesn’t let the video start', () => {
    player.blocked = true
    roomIs('waiting', 0)
    pass(13_000)
    expect(views).toEqual(['tap'])
    player.blocked = false
    player.play()
    pass(2000)
    expect(views).toEqual(['tap', 'loading', 'ready'])
  })

  it('wakes up a film that says it plays but stands still', () => {
    player.loading = true
    roomIs('waiting', 0)
    pass(11_000)
    expect(player.commands).not.toContain('seek')
    pass(3000)
    expect(player.commands.filter((name) => name === 'seek')).toHaveLength(1)
    player.loading = false
    pass(1000)
    expect(last()).toMatchObject({ type: 'status', status: 'ready' })
  })

  it('catches up when the others are watching already', () => {
    roomIs('playing', 600)
    pass(6000)
    expect(off()).toBeLessThan(DRIFT_S)
    expect(player.playing).toBe(true)
  })
})

describe('adverts', () => {
  beforeEach(() => {
    player.adverts = 30_000
    roomIs('waiting', 0)
    pass(30_500)
    expect(last()).toMatchObject({ status: 'ready' })
  })

  it('doesn’t pause the one who was waited for: the room starts a moment later', () => {
    expect(player.playing).toBe(true)
    pass(300)
    roomIs('playing', 0, { since: clock + 300 })
    pass(5000)
    expect(player.commands.filter((name) => name === 'pause')).toEqual([])
    expect(off()).toBeLessThan(DRIFT_S)
  })

  it('one more advert after a pause is loading, not a pause by the person', () => {
    pass(3000)
    expect(player.playing).toBe(false)
    player.again = 15_000
    sent.length = 0
    roomIs('playing', 0)
    pass(1000)
    expect(sent).toEqual([expect.objectContaining({ type: 'status', status: 'stalled' })])
    roomIs('holding', player.time)
    player.commands.length = 0
    pass(13_000)
    expect(player.commands).toEqual([])
    pass(2000)
    expect(last()).toMatchObject({ type: 'status', status: 'ready' })
    roomIs('playing', player.time)
    pass(3000)
    expect(off()).toBeLessThan(DRIFT_S)
    expect(sent.every((message) => message.type === 'status')).toBe(true)
  })
})

describe('the person uses the player', () => {
  it('tells the room about a pause, a play and a seek', () => {
    watching()
    player.pause()
    expect(last()).toMatchObject({ type: 'pause', seq, at: player.time })
    roomIs('paused', player.time)
    pass(3000)
    player.play()
    expect(last()).toMatchObject({ type: 'play', seq })
    player.commands.length = 0
    roomIs('playing', player.time, { since: clock + 300 })
    pass(1000)
    expect(player.commands).toEqual([])
    player.seek(1200)
    pass(300)
    expect(last()).toMatchObject({ type: 'seek', seq, at: 1200 })
  })

  it('tells only the last place of a drag along the bar', () => {
    watching()
    for (const to of [100, 200, 300]) {
      player.seek(to)
      pass(100)
    }
    pass(300)
    const seeks = sent.filter((message) => message.type === 'seek')
    expect(seeks).toEqual([expect.objectContaining({ at: 300 })])
  })

  it('goes back to the others when this person may not control', () => {
    watching(0, { control: false })
    player.pause()
    pass(500)
    expect(player.playing).toBe(true)
    player.seek(1200)
    pass(2000)
    expect(off()).toBeLessThan(DRIFT_S)
    expect(refused).toBe(2)
    expect(sent).toEqual([])
  })

  it('does as the room says when the room refuses', () => {
    watching()
    player.pause()
    // The answer is the room as it was.
    sync.update(room)
    pass(500)
    expect(player.playing).toBe(true)
  })
})

describe('the room commands', () => {
  it('a pause, a seek and a play of somebody else, without an echo', () => {
    watching()
    roomIs('paused', player.time - 1)
    pass(1500)
    expect(player.playing).toBe(false)
    expect(off()).toBeLessThan(0.1)
    roomIs('playing', player.time)
    pass(1000)
    roomIs('playing', 2000)
    pass(3000)
    expect(off()).toBeLessThan(DRIFT_S)
    expect(sent).toEqual([])
  })

  it('leaves a small difference alone and corrects a bigger one once', () => {
    watching()
    player.time -= 1
    pass(20_000)
    expect(player.commands).toEqual([])
    player.time -= 3
    pass(5000)
    expect(player.commands).toEqual(['seek'])
    expect(off()).toBeLessThan(DRIFT_S)
  })
})

describe('the video doesn’t load', () => {
  it('says so after two seconds, loads on while the others wait, and says when it goes', () => {
    watching(0)
    player.loading = true
    pass(2300)
    expect(sent).toEqual([expect.objectContaining({ type: 'status', status: 'stalled' })])
    expect(player.commands).toEqual([])
    roomIs('holding', player.time)
    pass(5000)
    expect(player.playing).toBe(true)
    player.loading = false
    pass(300)
    expect(last()).toMatchObject({ type: 'status', status: 'ready' })
    roomIs('playing', player.time)
    pass(1000)
    expect(player.playing).toBe(true)
  })

  it('wakes up a film that stopped without a word, and nobody is paused by that', () => {
    roomIs('playing', 0)
    sync.tick()
    pass(5000)
    sent.length = 0
    player.frozen = true
    pass(2500)
    expect(last()).toMatchObject({ type: 'status', status: 'stalled' })
    roomIs('holding', player.time)
    pass(8000)
    expect(player.frozen).toBe(false)
    expect(last()).toMatchObject({ type: 'status', status: 'ready' })
    expect(sent.map((message) => message.type)).not.toContain('pause')
  })

  it('stands still while somebody else loads', () => {
    watching()
    roomIs('holding', player.time)
    pass(5000)
    expect(player.playing).toBe(false)
    expect(sent).toEqual([])
  })
})

describe('the end', () => {
  it('stops the next episode that the player starts by itself', () => {
    watching(3594)
    player.time = 0
    pass(200)
    expect(sent).toEqual([{ type: 'ended', take: 1 }])
    pass(3000)
    expect(player.playing).toBe(false)
    expect(player.time).toBeLessThan(5)
  })

  it('a film that stops at its last second is not a pause', () => {
    watching(3590)
    player.time = 3600
    player.pause()
    expect(sent).toEqual([{ type: 'ended', take: 1 }])
  })
})

it('leaves the player alone without a connection, and returns to the room after it', () => {
  watching()
  sync.update(null)
  player.pause()
  pass(5000)
  expect(player.playing).toBe(false)
  expect(sent).toEqual([])
  sync.update(room)
  sync.greet()
  pass(3000)
  expect(last()).toMatchObject({ type: 'status', status: 'ready' })
  expect(player.playing).toBe(true)
  expect(off()).toBeLessThan(DRIFT_S)
})

describe('a browser that interrupts the video by itself', () => {
  /** The film goes on, but the player doesn't say "play" again. */
  const interrupt = () => sync.event('pause', player.time)

  it('a film that moves is ready, even without the word "play"', () => {
    roomIs('waiting', 0)
    pass(200)
    interrupt()
    pass(3000)
    expect(sent[0]).toMatchObject({ type: 'status', status: 'ready' })
  })

  it('still does what the room says afterwards', () => {
    watching()
    interrupt()
    roomIs('paused', player.time)
    pass(3000)
    expect(player.playing).toBe(false)
    expect(off()).toBeLessThan(0.5)
  })

  it('a pause that is over at once doesn’t leave everybody paused', () => {
    watching()
    player.pause()
    const { at } = last() as { at: number }
    player.play()
    // News about something else, such as the call, is no answer yet.
    sync.update({ ...room! })
    roomIs('paused', at)
    pass(500)
    expect(last()).toMatchObject({ type: 'play', seq })
    roomIs('playing', player.time)
    pass(3000)
    expect(player.playing).toBe(true)
    expect(off()).toBeLessThan(DRIFT_S)
  })
})
