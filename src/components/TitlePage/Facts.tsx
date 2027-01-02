import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { CrewMember } from '../../types/tmdb'
import type { KeyCrewMember } from '../../utils/person'
import FullCrew from '../FullCrew/FullCrew'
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

const JOBS_SHOWN = 5
const NAMES_SHOWN = 3

/** The people behind the title by what they did; everyone else opens under them. */
export function Crew({ people, everyone }: { people: KeyCrewMember[]; everyone: CrewMember[] }) {
  const { t } = useTranslation('person')
  const jobs = [...new Set(people.flatMap((person) => person.jobs.slice(0, 1)))]
  return (
    <>
      <dl className={styles.facts}>
        {jobs.slice(0, JOBS_SHOWN).map((job) => (
          <div key={job}>
            <dt>{t(`jobs.${job}`)}</dt>
            <dd>
              {people
                .filter((person) => person.jobs[0] === job)
                .slice(0, NAMES_SHOWN)
                .map((person) => (
                  <Link key={person.id} to={`/person/${person.id}`}>
                    {person.name}
                  </Link>
                ))}
            </dd>
          </div>
        ))}
      </dl>
      <FullCrew crew={everyone} />
    </>
  )
}
