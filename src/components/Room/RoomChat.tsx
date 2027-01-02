import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_TEXT, type RoomEntry, type RoomPerson } from '../../../api/_lib/room'
import Button from '../../shared/ui/Button/Button'
import IconButton from '../../shared/ui/IconButton/IconButton'
import { cx } from '../../shared/lib/cx'
import { eventText } from './eventText'
import MiniTicket from '../Ticket/MiniTicket'
import PersonAvatar from './PersonAvatar'
import styles from './Room.module.css'

interface RoomChatProps {
  log: readonly RoomEntry[]
  people: RoomPerson[]
  me: string
  /** Written by me, but the room doesn't have it yet. */
  unsent: readonly string[]
  onSend: (text: string) => void
}

/** This close to the end counts as reading the newest. */
const NEAR_PX = 60

/** Messages and, in grey, what has happened in the room. */
export default function RoomChat({ log, people, me, unsent, onSend }: RoomChatProps) {
  const { t } = useTranslation('room')
  const [text, setText] = useState('')
  const [below, setBelow] = useState(false)
  const list = useRef<HTMLOListElement>(null)
  const atEnd = useRef(true)
  const latest = log[log.length - 1]

  const toEnd = () => list.current?.scrollTo({ top: list.current.scrollHeight })

  // New lines are followed only by those who read the newest ones; others stay where they are.
  useLayoutEffect(() => {
    if (atEnd.current || latest?.uid === me) toEnd()
  }, [latest, me])
  useLayoutEffect(() => {
    if (unsent.length > 0) toEnd()
  }, [unsent.length])

  function handleScroll() {
    const box = list.current
    if (!box) return
    atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_PX
    setBelow(!atEnd.current)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    onSend(text)
    setText('')
  }

  return (
    <div className={styles.chat}>
      <ol
        ref={list}
        className={styles.log}
        role="log"
        aria-label={t('chat.label')}
        tabIndex={0}
        onScroll={handleScroll}
      >
        {log.length === 0 && <li className={styles.event}>{t('chat.empty')}</li>}
        {log.map((entry) => {
          if (entry.kind === 'text') {
            const person = people.find((other) => other.uid === entry.uid)
            return (
              <li key={entry.id} className={cx(styles.message, entry.uid === me && styles.own)}>
                <PersonAvatar
                  person={person ?? { name: entry.name, photoURL: null, avatar: null }}
                  size={28}
                />
                <div className={styles.bubble}>
                  <span className={styles.author}>
                    {entry.uid === me ? t('panel.you') : entry.name}
                  </span>
                  <span className={styles.words}>{entry.text}</span>
                </div>
              </li>
            )
          }
          const event = eventText(entry, t)
          return (
            <li key={entry.id} className={styles.event} data-event={entry.kind}>
              {entry.kind === 'joined' && <MiniTicket torn width={64} />}
              {event.text}
              {event.time && <span className={styles.time}>{event.time}</span>}
            </li>
          )
        })}
        {unsent.map((words, index) => (
          <li key={`unsent-${index}`} className={cx(styles.message, styles.own, styles.unsent)}>
            {/* .own hides its first child: the face of whoever writes. */}
            <span />
            <div className={styles.bubble}>
              <span className={styles.words}>{words}</span>
              <span className={styles.sending}>{t('chat.sending')}</span>
            </div>
          </li>
        ))}
      </ol>
      {below && (
        <Button size="sm" icon="chevron-down" className={styles.below} onClick={toEnd}>
          {t('chat.new')}
        </Button>
      )}
      <form className={styles.write} onSubmit={handleSubmit}>
        <input
          className={styles.input}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('chat.placeholder')}
          aria-label={t('chat.placeholder')}
          maxLength={MAX_TEXT}
          autoComplete="off"
          enterKeyHint="send"
        />
        <IconButton type="submit" icon="send" label={t('chat.send')} disabled={!text.trim()} />
      </form>
    </div>
  )
}
