// The room this tab is in, so that a reload comes straight back instead of stopping at the door.
const KEY = 'movietime.room.v1'
/** The room in which this tab has already said whether it wants into the call. */
const VOICE_KEY = 'movietime.room.voice.v1'

function remember(key: string, id: string): void {
  try {
    sessionStorage.setItem(key, id)
  } catch {
    // Storage disabled: after a reload the page asks again.
  }
}

function isRemembered(key: string, id: string): boolean {
  try {
    return sessionStorage.getItem(key) === id
  } catch {
    return false
  }
}

export const rememberRoom = (id: string) => remember(KEY, id)
export const wasInRoom = (id: string) => isRemembered(KEY, id)
export const rememberVoiceAnswer = (id: string) => remember(VOICE_KEY, id)
export const wasVoiceAnswered = (id: string) => isRemembered(VOICE_KEY, id)
