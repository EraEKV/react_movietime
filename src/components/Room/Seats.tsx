import { useTranslation } from 'react-i18next'
import { MAX_PEOPLE, type RoomPerson } from '../../../api/_lib/room'
import { cx } from '../../shared/lib/cx'
import Icon from '../../shared/ui/Icon/Icon'
import Menu, { type MenuItem } from '../../shared/ui/Menu/Menu'
import PersonAvatar from './PersonAvatar'
import styles from './Seats.module.css'

interface SeatsProps {
  people: RoomPerson[]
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
  return (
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
      {people.length < MAX_PEOPLE && (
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
  )
}
