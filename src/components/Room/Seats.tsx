import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  INVITE_AGAIN_MS,
  MAX_PEOPLE,
  type RoomGuest,
  type RoomPerson,
} from '../../../api/_lib/room'
import { cx } from '../../shared/lib/cx'
import Button from '../../shared/ui/Button/Button'
import Icon from '../../shared/ui/Icon/Icon'
import Menu, { type MenuItem } from '../../shared/ui/Menu/Menu'
import MiniTicket from '../Ticket/MiniTicket'
import PersonAvatar from './PersonAvatar'
import styles from './Seats.module.css'

interface SeatsProps {
  people: RoomPerson[]
  /** Invited and not here yet: a ticket in place of the face. */
  awaited: RoomGuest[]
  /** Server time, ms. */
  now: number
  /** Sends the invitation once more; rejects when it didn't go. */
  onRemind: (uid: string) => Promise<unknown>
  me: string
  owner: string
  talking: readonly string[]
  /** What this person is doing now, in words: for the tip and for a screen reader. */
  noteOf: (person: RoomPerson) => string
  /** For whoever runs the room: what can be done with somebody. */
  actionsFor: ((person: RoomPerson) => MenuItem[]) | null
  onInvite: () => void
}

/** Everybody in the room as a row of faces; the first free seat invites somebody. */
export default function Seats(props: SeatsProps) {
  const { people, me, owner, talking, noteOf, actionsFor, onInvite } = props
  const { t } = useTranslation('room')
  const waiting = props.awaited.slice(0, MAX_PEOPLE - people.length)
  return (
    <>
      <ul className={styles.seats}>
        {people.map((person) => {
          const name = person.uid === me ? t('panel.you') : person.name
          const note = [
            person.uid === owner && t(person.uid === me ? 'panel.ownerYou' : 'panel.owner'),
            noteOf(person),
          ]
            .filter(Boolean)
            .join(', ')
          const face = (
            <span className={cx(styles.face, talking.includes(person.uid) && styles.talking)}>
              <PersonAvatar person={person} size={48} />
              {person.voice?.muted ? (
                <span className={styles.mark}>
                  <Icon name="mic-off" size={14} />
                </span>
              ) : (
                person.status !== 'ready' && (
                  <span className={styles.mark}>
                    <Icon name="clock" size={14} />
                  </span>
                )
              )}
            </span>
          )
          return (
            <li key={person.uid} title={`${person.name}: ${note}`}>
              {actionsFor && person.uid !== me ? (
                <Menu
                  label={`${t('panel.manage', { name: person.name })}. ${note}`}
                  triggerClassName={styles.button}
                  trigger={face}
                  items={actionsFor(person)}
                />
              ) : (
                <>
                  {face}
                  <span className="sr-only">{note}</span>
                </>
              )}
              <b>{name}</b>
            </li>
          )
        })}
        {waiting.map((guest) => (
          <li
            key={guest.uid}
            className={styles.awaited}
            title={`${guest.name}: ${t('seats.sent')}`}
          >
            <button
              type="button"
              className={cx(styles.button, styles.face)}
              aria-label={`${guest.name}: ${t('seats.sent')}. ${t('panel.invite')}`}
              // Tickets may take every seat: the way to invite somebody else stays here.
              onClick={onInvite}
            >
              <PersonAvatar person={guest} size={48} />
              <MiniTicket width={58} className={styles.ticket} />
            </button>
            <b>{guest.name}</b>
          </li>
        ))}
        {people.length + waiting.length < MAX_PEOPLE && (
          <li>
            <button
              type="button"
              className={cx(styles.button, styles.free)}
              aria-label={t('panel.invite')}
              onClick={onInvite}
            >
              <Icon name="plus" size={20} />
            </button>
            <span>{t('panel.inviteSeat')}</span>
          </li>
        )}
      </ul>
      {waiting.map((guest) => (
        <Awaited key={guest.uid} guest={guest} mine={guest.by === me} {...props} />
      ))}
    </>
  )
}

/** "The ticket is sent" and a way to remind; only whoever has invited them can. */
function Awaited({
  guest,
  mine,
  now,
  onRemind,
}: Pick<SeatsProps, 'now' | 'onRemind'> & { guest: RoomGuest; mine: boolean }) {
  const { t } = useTranslation('room')
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle')
  // The server takes one a minute; the button says the same.
  const fresh = now - guest.at < INVITE_AGAIN_MS
  return (
    <div className={styles.remind}>
      <span role="status">
        {guest.name}: {t(state === 'failed' ? 'seats.failed' : 'seats.sent')}
      </span>
      {mine && (
        <Button
          size="sm"
          icon="bell"
          disabled={fresh}
          loading={state === 'sending'}
          aria-label={`${t('seats.remind')}: ${guest.name}`}
          onClick={() => {
            setState('sending')
            onRemind(guest.uid).then(
              () => setState('idle'),
              () => setState('failed'),
            )
          }}
        >
          {t('seats.remind')}
        </Button>
      )}
    </div>
  )
}
