import type { ReactNode } from 'react'
import styles from './Mood.module.css'

interface MoodNoteProps {
  title: string
  body: string
  /** An action or the examples. */
  children?: ReactNode
}

/** Anything but a normal list: few results, nothing, the daily limit, an error. */
export default function MoodNote({ title, body, children }: MoodNoteProps) {
  return (
    <div className={styles.note} role="status">
      <h2 className={styles.noteTitle}>{title}</h2>
      <p className={styles.noteBody}>{body}</p>
      {children}
    </div>
  )
}
