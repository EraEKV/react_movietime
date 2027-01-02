// Keeps Player 3 on this page together with the room. It gets what the player posts and what the
// room says, and answers with commands for the player and messages for the room. The player says
// the same "pause" for a person's tap and for our own command, so everything here compares what
// the player does with what the room wants: a difference we didn't cause is the person's wish.
import { type RoomClientMessage, type RoomPlay, timeAt } from '../../api/_lib/room'

export type PlayerCommand = { api: 'play' | 'pause' | 'duration' } | { api: 'seek'; value: number }

/** How the player on this page is doing; `tap` asks the person to press play in it. */
export type PlayerView = 'loading' | 'tap' | 'ready' | 'stalled'

export interface SyncRoom {
  take: number
  play: RoomPlay
  /** This person may pause and seek for everybody. */
  control: boolean
}

export interface SyncDeps {
  command: (command: PlayerCommand) => void
  send: (message: RoomClientMessage) => void
  /** The server's time and this device's own, ms. */
  now: () => number
  clock: () => number
  onView: (view: PlayerView) => void
  /** Pressed something in the player without the right to. */
  onRefused: () => void
}

/** Smaller differences are left alone: every correction is a visible jump. */
export const DRIFT_S = 1.5
/** Right after a change or coming in, the picture jumps anyway. */
const FRESH_DRIFT_S = 1
const CORRECT_EVERY_MS = 10_000
/** Paused, a correction disturbs nobody, so everybody stands on the same picture. */
const PAUSED_DRIFT_S = 0.5
/** A seek takes about this long to load, and the film goes on meanwhile. */
const SEEK_S = 0.5
const SEEK_MS = 4000
/** Standing still for this long means the video doesn't load. */
const STALL_MS = 2000
/** After a command the player needs time anyway. */
const SETTLE_MS = 4000
/** The player answers in a hundredth of a second; an unanswered command is given again. */
const COMMAND_MS = 1500
const REPLY_MS = 2000
/** Dragging along the bar: only the last place counts. */
const DRAG_MS = 200
/** Without any sign from the player for this long, a tap is probably needed. */
const TAP_MS = 12_000
/** An advert takes up to half a minute; much longer means something is wrong. */
const STUCK_MS = 75_000
const START_AGAIN_MS = 3000
/** The player goes on to the next episode by itself: from the last seconds to the first. */
const END_S = 20
const RESTART_S = 30

export class RoomSync {
  private readonly deps: SyncDeps
  private room: SyncRoom | null = null
  private view: PlayerView = 'loading'
  /** The film itself has moved: adverts are over and the player can be commanded. */
  private ready = false
  private moves = 0
  private playing = false
  /** The player has answered at all. */
  private heardAt: number | null = null
  private position = 0
  private positionAt: number
  private movedAt: number
  private readonly openedAt: number
  private length: number | null = null
  private commanded: { api: 'play' | 'pause'; at: number } | null = null
  private actedAt = -Infinity
  private seeking: { to: number; at: number } | null = null
  private correctedAt = -Infinity
  /** The room has just changed: its new place is taken at once, without waiting for a turn. */
  private fresh = false
  /** Seeks to the same place while paused: a version that is shorter never gets there. */
  private tries = 0
  /** A wish of this person the room hasn't answered yet. */
  private askedAt = -Infinity
  private drag: { to: number; at: number } | null = null
  private over = false

  constructor(deps: SyncDeps) {
    this.deps = deps
    this.openedAt = this.positionAt = this.movedAt = deps.clock()
  }

  /** Where the video on this page is, seconds. */
  get at(): number {
    return this.position
  }

  /** What the room says now; null while there is no connection: then the player is left alone. */
  update(room: SyncRoom | null) {
    // Something new, or a refusal: either way the question is answered.
    this.askedAt = -Infinity
    if (room?.play.seq !== this.room?.play.seq) {
      this.fresh = true
      this.tries = 0
    }
    this.room = room
    this.follow()
  }

  /** The room forgets how our player is when the connection breaks. */
  greet() {
    if (this.ready) this.report()
  }

  private report() {
    if (!this.room) return
    const status = this.view === 'ready' ? 'ready' : this.ready ? 'stalled' : 'loading'
    const { take } = this.room
    this.deps.send({ type: 'status', take, status, at: this.position, length: this.length })
  }

  private show(view: PlayerView) {
    if (view === this.view) return
    const before = this.view
    this.view = view
    this.deps.onView(view)
    const known = (value: PlayerView) => (value === 'tap' && this.ready ? 'stalled' : value)
    if (known(view) !== known(before) && this.ready) this.report()
  }

  private target = () => (this.room ? timeAt(this.room.play, this.deps.now()) : 0)

  /** Whether the room wants the video on this page to go. */
  private wanted(): boolean {
    if (!this.room) return false
    const { phase, since } = this.room.play
    // Everybody waits for us: the only way to know that it loads again is to let it go.
    if (phase === 'holding') return this.view !== 'ready'
    return phase === 'playing' && this.deps.now() >= since
  }

  private order(api: 'play' | 'pause') {
    const now = this.deps.clock()
    if (this.commanded?.api === api && now - this.commanded.at < COMMAND_MS) return
    this.commanded = { api, at: now }
    if (api === 'play') this.actedAt = now
    this.deps.command({ api })
  }

  private seek(to: number) {
    const now = this.deps.clock()
    this.seeking = { to, at: now }
    this.actedAt = now
    this.deps.command({ api: 'seek', value: Math.round(to * 1000) / 1000 })
  }

  /** What the player has posted. */
  event(event: string, seconds: number) {
    switch (event) {
      case 'timeupdate':
        return this.moved(seconds)
      case 'seek':
        return this.sought(seconds)
      case 'duration':
        if (seconds > 0 && seconds !== this.length) {
          this.length = seconds
          this.report()
        }
        return
      case 'play':
        return this.played()
      case 'pause':
        return this.paused(seconds)
    }
  }

  private place(seconds: number) {
    const now = this.deps.clock()
    if (seconds !== this.position) this.movedAt = now
    this.position = seconds
    this.positionAt = now
  }

  private moved(seconds: number) {
    const before = this.position
    const step = seconds - before
    this.place(seconds)
    if (!this.ready) {
      // Two steps in a row: the film goes, not a single jump to the place to start from.
      if (this.playing && step > 0 && step < 5) this.moves++
      if (this.moves >= 2) this.begin()
      return
    }
    if (this.restarted(before, seconds)) return this.finish()
    if (step !== 0 && Math.abs(step) < 5 && this.view !== 'ready') {
      this.show('ready')
      this.follow()
    }
  }

  private begin() {
    this.ready = true
    this.view = 'ready'
    this.deps.onView('ready')
    this.deps.command({ api: 'duration' })
    this.report()
    this.follow()
  }

  private restarted = (before: number, seconds: number) =>
    this.length !== null && before > this.length - END_S && seconds < RESTART_S && !this.seeking

  private finish() {
    this.order('pause')
    if (this.over || !this.room) return
    this.over = true
    this.deps.send({ type: 'ended', take: this.room.take })
  }

  private sought(seconds: number) {
    const before = this.position
    const ours = this.seeking && Math.abs(seconds - this.seeking.to) < DRIFT_S
    if (!ours && this.ready && this.restarted(before, seconds)) {
      this.place(seconds)
      return this.finish()
    }
    this.place(seconds)
    if (ours) this.seeking = null
    else if (this.ready && Math.abs(seconds - this.target()) > DRIFT_S) {
      if (this.room?.control) this.drag = { to: seconds, at: this.deps.clock() }
      else this.refuse()
    }
  }

  private played() {
    this.playing = true
    this.heardAt ??= this.deps.clock()
    if (!this.ready) this.show('loading')
    if (!this.ready || this.wanted() || this.caused('play')) return
    this.ask('play')
  }

  private paused(seconds: number) {
    this.playing = false
    this.place(seconds)
    if (!this.ready) return
    if (this.length !== null && seconds >= this.length - 1) return this.finish()
    if (!this.wanted() || this.caused('pause')) return
    this.ask('pause')
  }

  private caused = (api: 'play' | 'pause') =>
    this.commanded?.api === api && this.deps.clock() - this.commanded.at < COMMAND_MS

  private refuse() {
    this.deps.onRefused()
    this.fresh = true
    // At once: nothing of theirs is waiting for an answer.
    this.follow()
  }

  private ask(type: 'play' | 'pause' | 'seek', at = this.position) {
    if (!this.room) return
    if (!this.room.control) return this.refuse()
    this.askedAt = this.deps.clock()
    this.commanded = null
    this.deps.send({ type, seq: this.room.play.seq, at })
  }

  /** Several times a second: everything that depends on time passing. */
  tick() {
    const now = this.deps.clock()
    if (!this.ready) return this.start(now)
    if (this.drag && now - this.drag.at >= DRAG_MS) {
      const { to } = this.drag
      this.drag = null
      this.ask('seek', to)
    }
    this.follow()
    const stuck = now - this.movedAt > STALL_MS && now - this.actedAt > SETTLE_MS
    if (this.wanted() && stuck && this.askedAt === -Infinity) {
      this.show(this.playing ? 'stalled' : 'tap')
    } else if (!this.wanted() && this.view !== 'ready') this.show('ready')
  }

  /** Opens the film: a command works like a tap when the page has been tapped before. */
  private start(now: number) {
    if (this.heardAt === null && now - this.actedAt > START_AGAIN_MS) {
      this.actedAt = now
      this.deps.command({ api: 'play' })
    }
    const silent =
      this.heardAt === null ? now - this.openedAt > TAP_MS : now - this.heardAt > STUCK_MS
    if (silent) this.show('tap')
  }

  /** Brings the player to where the room is. */
  private follow() {
    const { room } = this
    if (!room || !this.ready || this.drag) return
    const now = this.deps.clock()
    if (now - this.askedAt < REPLY_MS) return
    this.askedAt = -Infinity
    const { phase } = room.play
    const wanted = this.wanted() && !this.over
    if (wanted !== this.playing) this.order(wanted ? 'play' : 'pause')

    // At the end everybody stands where they are; the one who is waited for loads in peace.
    if (this.over || phase === 'ended' || (phase === 'holding' && wanted)) return
    if (this.seeking && now - this.seeking.at < SEEK_MS) return
    this.seeking = null
    const moving = this.playing && now - this.movedAt < 1000
    const here = this.position + (moving ? (now - this.positionAt) / 1000 : 0)
    const off = Math.abs(here - this.target())
    if (!wanted) {
      if (off > PAUSED_DRIFT_S && this.tries++ < 2) this.seek(this.target())
      return
    }
    // A video that stands still isn't late, it is loading: a seek would only start that over.
    const { fresh } = this
    this.fresh = false
    if (
      off > (fresh ? FRESH_DRIFT_S : DRIFT_S) &&
      (fresh || (moving && now - this.correctedAt > CORRECT_EVERY_MS))
    ) {
      this.correctedAt = now
      this.seek(this.target() + SEEK_S)
    }
  }
}
