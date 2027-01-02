// Player 3 now and then loads deaf: it plays when somebody presses play in it, but tells the page
// nothing and takes no commands (about one load of eight on an iPhone). Then the room would wait
// for it forever, so it is asked something harmless and opened again when it is silent.

export interface PlayerEarDeps {
  /** Any command that the player answers at once, also before the start. */
  ask: () => void
  reload: () => void
  clock: () => number
}

/** A good one answers in a quarter of a second; counted from when all of it has loaded. */
export const DEAF_MS = 3000
const ASK_EVERY_MS = 500

export function createPlayerEar({ ask, reload, clock }: PlayerEarDeps) {
  let loadedAt: number | null = null
  let askedAt = -Infinity
  let done = false
  return {
    /** The page of the player is there with its scripts. */
    loaded: () => void (loadedAt ??= clock()),
    /** It has said anything at all. */
    heard: () => void (done = true),
    tick() {
      if (done || loadedAt === null) return
      const now = clock()
      if (now - loadedAt > DEAF_MS) {
        done = true
        reload()
      } else if (now - askedAt >= ASK_EVERY_MS) {
        askedAt = now
        ask()
      }
    },
  }
}
