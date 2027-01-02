import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_PEOPLE, type RoomPerson, type RoomView } from '../../../api/_lib/room'
import { cx } from '../../shared/lib/cx'
import Badge from '../../shared/ui/Badge/Badge'
import Button from '../../shared/ui/Button/Button'
import { buttonClass } from '../../shared/ui/Button/variants'
import Dialog from '../../shared/ui/Dialog/Dialog'
import Icon from '../../shared/ui/Icon/Icon'
import IconButton from '../../shared/ui/IconButton/IconButton'
import Menu, { type MenuItem } from '../../shared/ui/Menu/Menu'
import Tabs from '../../shared/ui/Tabs/Tabs'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import { clockTime } from '../../utils/roomLine'
import { inviteToRoom } from '../../services/roomService'
import InviteFriends from './InviteFriends'
import Seats from './Seats'
import VoiceBar, { MicButton, type Call } from './VoiceBar'
import PersonAvatar from './PersonAvatar'
import styles from './Room.module.css'

export type PanelTab = 'chat' | 'video'

interface RoomPanelProps {
  room: RoomView
  me: string
  film: boolean
  tab: PanelTab
  onTab: (tab: PanelTab) => void
  /** Server time, ms: for how long they have been together. */
  now: number
  kino: boolean
  onKino: () => void
  folded: boolean
  onFold: (folded: boolean) => void
  unread: number
  onRemove: (uid: string) => void
  onLeave: () => void
  onClose: () => void
  call: Call
  onAllowCall: (on: boolean) => void
  onMute: (uid: string) => void
  onVoiceAccess: (uid: string, on: boolean) => void
  chat: ReactNode
  video: ReactNode
}

/** Beside the video: who is here, the way in for others, the chat and the episodes. */
export default function RoomPanel(props: RoomPanelProps) {
  const { room, me, call, film, tab, onTab, kino, onKino, folded, onFold, unread } = props
  const { t } = useTranslation('room')
  const [dialog, setDialog] = useState<'invite' | 'close' | RoomPerson | null>(null)
  const newDesign = useNewDesign()
  const mine = room.owner === me
  const since = newDesign && room.togetherSince
  const free = room.people.length < MAX_PEOPLE
  const removing = typeof dialog === 'object' ? dialog : null

  const menu: MenuItem[] = [
    ...(mine
      ? ([
          {
            label: t(room.voice ? 'panel.callOff' : 'panel.callOn'),
            icon: 'headphones',
            onSelect: () => props.onAllowCall(!room.voice),
          },
          {
            label: t('panel.close'),
            icon: 'trash',
            danger: true,
            onSelect: () => setDialog('close'),
          },
          { kind: 'divider' },
        ] satisfies MenuItem[])
      : []),
    { label: t('panel.leave'), icon: 'logout', onSelect: props.onLeave },
  ]

  /** What whoever runs the room can do with somebody: never turn their microphone on. */
  const actionsFor = (person: RoomPerson): MenuItem[] => [
    ...(person.voice && !person.voice.muted
      ? ([
          {
            label: t('panel.mute'),
            icon: 'mic-off',
            onSelect: () => props.onMute(person.uid),
          },
        ] satisfies MenuItem[])
      : []),
    ...(room.voice
      ? ([
          {
            label: t(person.noVoice ? 'panel.voiceOpen' : 'panel.voiceClose'),
            icon: 'headphones',
            onSelect: () => props.onVoiceAccess(person.uid, person.noVoice),
          },
          { kind: 'divider' },
        ] satisfies MenuItem[])
      : []),
    {
      label: t('panel.remove'),
      icon: 'logout',
      danger: true,
      onSelect: () => setDialog(person),
    },
  ]

  const dialogs = (
    <>
      <Dialog open={dialog === 'invite'} onClose={() => setDialog(null)} title={t('invite.title')}>
        <InviteFriends roomId={room.id} inside={room.people.map((person) => person.uid)} />
      </Dialog>
      <Dialog
        open={dialog === 'close'}
        onClose={() => setDialog(null)}
        title={t('panel.close')}
        footer={
          <Button variant="danger-solid" onClick={props.onClose}>
            {t('panel.closeYes')}
          </Button>
        }
      >
        <p>{t('panel.closeBody')}</p>
      </Dialog>
      <Dialog
        open={removing !== null}
        onClose={() => setDialog(null)}
        title={t('panel.removeTitle')}
        footer={
          <Button
            variant="danger-solid"
            onClick={() => {
              if (removing) props.onRemove(removing.uid)
              setDialog(null)
            }}
          >
            {t('panel.removeYes')}
          </Button>
        }
      >
        <p>{t('panel.removeBody', { name: removing?.name ?? '' })}</p>
      </Dialog>
    </>
  )

  if (folded) {
    return (
      <aside className={styles.rail} aria-label={t('panel.label')}>
        <IconButton icon="chevron-left" label={t('panel.expand')} onClick={() => onFold(false)} />
        {room.people.map((person) => (
          <span
            key={person.uid}
            className={cx(styles.face, call.talking.includes(person.uid) && styles.talking)}
            title={person.name}
          >
            <PersonAvatar person={person} />
          </span>
        ))}
        <span className={styles.railRoom} />
        {call.state === 'on' && <MicButton call={call} />}
        <button
          type="button"
          className={styles.unread}
          aria-label={
            unread > 0 ? `${t('line.openChat')}, ${t('chat.new')}: ${unread}` : t('line.openChat')
          }
          onClick={() => {
            onTab('chat')
            onFold(false)
          }}
        >
          <Icon name="chat" size={20} />
          {unread > 0 && <span className={styles.count}>{unread}</span>}
        </button>
      </aside>
    )
  }

  return (
    <aside className={styles.panel} aria-label={t('panel.label')}>
      <header className={styles.panelHead}>
        <h2 className={styles.panelTitle}>{t('panel.label')}</h2>
        {since && (
          <p className={styles.since}>
            {t('panel.since')} <b>{clockTime((props.now - since) / 1000)}</b>
          </p>
        )}
        {/* In cinema mode the way out is above, with its name on it. */}
        {!kino && <IconButton icon="expand" label={t('panel.kino')} onClick={onKino} />}
        <IconButton icon="chevron-right" label={t('panel.collapse')} onClick={() => onFold(true)} />
        <Menu
          label={t('panel.more')}
          align="right"
          triggerClassName={buttonClass('ghost', 'md', { iconOnly: true })}
          trigger={<Icon name="more" size={20} />}
          items={menu}
        />
      </header>

      {newDesign ? (
        <Seats
          people={room.people}
          awaited={room.awaited ?? []}
          now={props.now}
          onRemind={(uid) => inviteToRoom(room.id, uid)}
          me={me}
          owner={room.owner}
          talking={call.talking}
          noteOf={(person) =>
            [voiceOf(person, call, t), statusOf(person, room, me, t)].filter(Boolean).join(', ')
          }
          actionsFor={mine ? actionsFor : null}
          onInvite={() => setDialog('invite')}
        />
      ) : (
        <ul className={styles.people}>
          {room.people.map((person) => (
            <li key={person.uid} className={styles.person}>
              <span
                className={cx(styles.face, call.talking.includes(person.uid) && styles.talking)}
              >
                <PersonAvatar person={person} />
              </span>
              <span className={styles.who}>
                <span className={styles.nameRow}>
                  <strong className={styles.name}>
                    {person.uid === me ? t('panel.you') : person.name}
                  </strong>
                  {person.uid === room.owner && (
                    <Badge>{t(person.uid === me ? 'panel.ownerYou' : 'panel.owner')}</Badge>
                  )}
                </span>
                <span className={styles.note}>
                  {[voiceOf(person, call, t), statusOf(person, room, me, t)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              {person.voice && (
                <Icon
                  name={person.voice.muted ? 'mic-off' : 'mic'}
                  size={18}
                  className={styles.voiceIcon}
                />
              )}
              {mine && person.uid !== me && (
                <Menu
                  label={t('panel.manage', { name: person.name })}
                  align="right"
                  triggerClassName={buttonClass('ghost', 'sm', { iconOnly: true })}
                  trigger={<Icon name="more" size={18} />}
                  items={actionsFor(person)}
                />
              )}
            </li>
          ))}
          {free && (
            <li className={styles.person}>
              <span className={styles.plus} aria-hidden="true">
                <Icon name="plus" size={16} />
              </span>
              <span className={styles.who}>
                <span>{t('panel.invite')}</span>
                <span className={styles.note}>
                  {t('panel.places', { count: room.people.length, max: MAX_PEOPLE })}
                </span>
              </span>
              <Button size="sm" icon="share" onClick={() => setDialog('invite')}>
                {t('invite.send')}
              </Button>
            </li>
          )}
        </ul>
      )}

      {room.voice && (
        <VoiceBar
          call={call}
          count={room.people.filter((person) => person.voice).length}
          names={room.people
            .filter((person) => person.uid !== me && person.voice)
            .map((person) => person.name)}
          closed={room.people.some((person) => person.uid === me && person.noVoice)}
        />
      )}

      <div className={styles.tabs}>
        <Tabs
          label={t('panel.label')}
          value={tab}
          onChange={onTab}
          panelId="room-tab"
          items={[
            { value: 'chat', label: t('panel.chat'), count: unread > 0 ? unread : undefined },
            { value: 'video', label: t(film ? 'panel.video' : 'panel.episodes') },
          ]}
        />
      </div>
      <div id="room-tab" role="tabpanel" className={styles.tabPanel}>
        {tab === 'chat' ? props.chat : props.video}
      </div>
      {dialogs}
    </aside>
  )
}

function voiceOf(
  person: RoomPerson,
  call: Call,
  t: ReturnType<typeof useTranslation<'room'>>['t'],
): string | null {
  if (person.noVoice) return t('call.closedFor')
  if (!person.voice) return null
  if (call.unreachable.includes(person.uid)) return t('call.unreachable')
  if (person.voice.muted) return t('call.muted')
  return call.talking.includes(person.uid) ? t('call.talking') : null
}

function statusOf(
  person: RoomPerson,
  room: RoomView,
  me: string,
  t: ReturnType<typeof useTranslation<'room'>>['t'],
): string {
  const { phase } = room.play
  if (person.status === 'loading') return t('status.loading')
  if (person.status === 'stalled') return t('status.stalled')
  if (phase === 'waiting') return t('status.waiting')
  if (phase !== 'playing') return t('status.paused')
  return t(person.uid === me ? 'status.watchingYou' : 'status.watching')
}
