import type { ReactNode } from 'react'
import styles from './RemoteReport.module.css'

/** What the TV really sends, in one line for a photo of the screen, so it isn't translated. */
export default function RemoteReport({ name, children }: { name: string; children: ReactNode }) {
  return (
    <p className={styles.report} aria-hidden="true">
      <b>{name}</b>
      {children}
      <span>
        {navigator.userAgent.match(/(Tizen|SamsungBrowser|Chrome|Web0S)\/?[ \d.]*/g)?.join(' ')}
      </span>
    </p>
  )
}
