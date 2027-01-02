import { useEffect, useRef, useState } from 'react'
import type { CallSnapshot, RoomCall } from '../services/callService'
import { iceServers, type RoomClient } from '../services/roomService'
import { useTimedState } from '../shared/hooks/useTimedState'
import { loadCleanVoice, saveCleanVoice } from '../storage/cleanVoiceStorage'

const OFF: CallSnapshot = {
  ...{ state: 'off', muted: false, noisy: false, talking: [], unreachable: [] },
}

/** Long enough to read why nobody hears them. */
const MUTED_MS = 8000

/** The voice call of the room this page is in. Its code is loaded by the first `join`. */
export function useRoomCall(client: RoomClient, me: string) {
  const [snapshot, setSnapshot] = useState(OFF)
  const [clean, setClean] = useState(loadCleanVoice)
  const [mutedForMe, showMutedForMe] = useTimedState<true>(MUTED_MS)
  const call = useRef<RoomCall | null>(null)

  useEffect(() => {
    let open = client.getSnapshot().status === 'open'
    const deafen = client.onSignal((from, data) => void call.current?.receive(from, data))
    const obey = client.onMuted(() => {
      call.current?.setMuted(true)
      showMutedForMe(true)
    })
    const stop = client.subscribe(() => {
      const { status, room } = client.getSnapshot()
      const back = status === 'open' && !open
      open = status === 'open'
      if (back) call.current?.returned()
      if (room && open) call.current?.update(room)
      if (status === 'closed' || status === 'refused') call.current?.leave()
    })
    return () => {
      stop()
      deafen()
      obey()
      call.current?.leave()
    }
  }, [client, showMutedForMe])

  async function join() {
    setSnapshot({ ...OFF, state: 'connecting' })
    try {
      const { RoomCall } = await import('../services/callService')
      call.current ??= new RoomCall({
        ...{ me, send: client.send, iceServers, onChange: setSnapshot },
        clean: loadCleanVoice(),
      })
      const { room } = client.getSnapshot()
      if (room) call.current.update(room)
      await call.current.join()
    } catch {
      setSnapshot({ ...OFF, state: 'failed' })
    }
  }

  return {
    ...snapshot,
    /** Just now somebody else has turned this microphone off. */
    mutedForMe: mutedForMe === true,
    clean,
    setClean: (on: boolean) => {
      setClean(on)
      saveCleanVoice(on)
      void call.current?.setClean(on)
    },
    join: () => void join(),
    leave: () => call.current?.leave(),
    toggleMuted: () => call.current?.setMuted(!snapshot.muted),
  }
}
