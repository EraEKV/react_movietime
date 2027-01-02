// Whether noise is taken out of this person's microphone in calls. On this device only: it
// depends on the microphone and the room around it. On until somebody turns it off.
export const CLEAN_VOICE_KEY = 'movietime.cleanVoice.v1'

export function loadCleanVoice(): boolean {
  try {
    return localStorage.getItem(CLEAN_VOICE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function saveCleanVoice(on: boolean): void {
  try {
    localStorage.setItem(CLEAN_VOICE_KEY, on ? 'on' : 'off')
  } catch {
    // Storage disabled: the choice applies until the page closes.
  }
}
