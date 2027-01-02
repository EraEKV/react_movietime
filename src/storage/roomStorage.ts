// The room this tab is in, so that a reload comes straight back instead of stopping at the door.
const KEY = 'movietime.room.v1'

export function rememberRoom(id: string): void {
  try {
    sessionStorage.setItem(KEY, id)
  } catch {
    // Storage disabled: after a reload the door is shown again.
  }
}

export function wasInRoom(id: string): boolean {
  try {
    return sessionStorage.getItem(KEY) === id
  } catch {
    return false
  }
}
