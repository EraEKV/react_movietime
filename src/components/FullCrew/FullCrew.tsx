import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useShowMore } from '../../shared/hooks/useShowMore'
import Icon from '../../shared/ui/Icon/Icon'
import Button from '../../shared/ui/Button/Button'
import ShowMore from '../../shared/ui/ShowMore/ShowMore'
import type { CrewMember } from '../../types/tmdb'
import { crewByDepartment, crewSize } from '../../utils/fullCrew'
import styles from './FullCrew.module.css'

/**
 * Everyone who worked on the title, by department (Directing, Writing, Camera…), behind a
 * button: a big production lists hundreds of names, and the key crew above covers most visits.
 * Each department folds on its own; only the first is open, so the way to any other is short.
 * Job names are TMDB's own wording; the departments are translated.
 */
export default function FullCrew({ crew }: { crew: CrewMember[] }) {
  const { t } = useTranslation('person')
  const [open, setOpen] = useState(false)
  const panel = useId()
  const departments = open ? crewByDepartment(crew) : []
  const size = crewSize(crew)
  if (size === 0) return null

  return (
    <div className={styles.root}>
      <Button
        block
        className={styles.toggle}
        iconRight="chevron-down"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
      >
        {open ? t('hideFullCrew') : t('fullCrew', { count: size })}
      </Button>

      <div id={panel} hidden={!open}>
        {departments.map(({ name, departmentKey, people }, i) => (
          <DepartmentFold
            key={name}
            label={departmentKey ? t(`departments.${departmentKey}`) : name}
            people={people}
            startOpen={i === 0}
          />
        ))}
      </div>
    </div>
  )
}

type Person = ReturnType<typeof crewByDepartment>[number]['people'][number]

/** A department: its name folds and unfolds the people under it. */
function DepartmentFold({
  label,
  people,
  startOpen,
}: {
  label: string
  people: Person[]
  startOpen: boolean
}) {
  const [open, setOpen] = useState(startOpen)
  const panel = useId()
  return (
    <section className={styles.department} aria-label={label}>
      <h3>
        <button
          type="button"
          className={styles.heading}
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen(!open)}
        >
          {label}
          <span className={styles.count}>{people.length}</span>
          <Icon name="chevron-down" size={18} />
        </button>
      </h3>
      <div id={panel} hidden={!open}>
        {open && <DepartmentPeople people={people} />}
      </div>
    </section>
  )
}

/** One department's people; a big department folds after 5 (phone) or 12 names. */
function DepartmentPeople({ people }: { people: Person[] }) {
  const more = useShowMore(people)
  return (
    <>
      <ul className={styles.people}>
        {more.visible.map((person) => (
          <li key={person.id}>
            <Link to={`/person/${person.id}`} className={styles.person}>
              <span className={styles.name}>{person.name}</span>
              <span className={styles.jobs}>{person.jobs.join(', ')}</span>
            </Link>
          </li>
        ))}
      </ul>
      {more.collapsible && (
        <ShowMore
          className={styles.more}
          expanded={more.expanded}
          total={people.length}
          onToggle={more.toggle}
        />
      )}
    </>
  )
}
