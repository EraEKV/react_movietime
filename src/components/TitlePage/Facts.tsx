import { useId, type ReactNode } from 'react'
import styles from './TitlePage.module.css'

/** A box beside the page with a heading of its own. */
export function Box({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  const heading = useId()
  return (
    <section id={id} className={styles.box} aria-labelledby={heading}>
      <h2 id={heading}>{title}</h2>
      {children}
    </section>
  )
}

export interface TitleFact {
  label: string
  value: string | null | undefined
}

export function Facts({ facts }: { facts: TitleFact[] }) {
  return (
    <dl className={styles.facts}>
      {facts.map(
        ({ label, value }) =>
          value && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ),
      )}
    </dl>
  )
}
