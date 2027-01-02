import type { TFunction } from 'i18next'
import type { RoomEntry } from '../../../api/_lib/room'
import { episodeCode } from '../../shared/lib/format'
import { clockTime } from '../../utils/roomLine'

type Event = Exclude<RoomEntry, { kind: 'text' }>

/** What has happened, in one sentence, and the time of the film it is about. */
export function eventText(entry: Event, t: TFunction<'room'>): { text: string; time?: string } {
  const { name } = entry
  switch (entry.kind) {
    case 'pause':
      return {
        text:
          entry.back === undefined
            ? t('event.pause', { name })
            : t('event.pauseBack', { name, time: clockTime(entry.back) }),
        time: clockTime(entry.at),
      }
    case 'play':
      return { text: t('event.play', { name }), time: clockTime(entry.at) }
    case 'seek':
      return {
        text: t('event.seek', { name }),
        time: `${clockTime(entry.from)} → ${clockTime(entry.to)}`,
      }
    case 'hold':
      return { text: t('event.hold', { name }), time: clockTime(entry.at) }
    case 'video':
      return {
        text: entry.episode
          ? t('event.episode', {
              name,
              code: episodeCode(entry.episode.season, entry.episode.episode),
            })
          : t('event.voiceOver', { name }),
      }
    default:
      return { text: t(`event.${entry.kind}`, { name }) }
  }
}
