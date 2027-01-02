import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../../shared/lib/cx'
import styles from './TitlePage.module.css'

export interface PageSection {
  id: string
  label: string
}

/** A section counts as the current one while it crosses this band of the window. */
const BAND = '-25% 0px -65% 0px'

/**
 * The sections of a long page in a floating bar: half on the cover, then it stays at the top.
 * It marks the section on screen.
 */
export default function SectionBar({
  sections,
  action,
}: {
  sections: PageSection[]
  action: ReactNode
}) {
  const { t } = useTranslation('catalog')
  const [current, setCurrent] = useState(sections[0]?.id)
  const row = useRef<HTMLUListElement>(null)
  const ids = sections.map((section) => section.id).join(',')

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const shown = entries.find((entry) => entry.isIntersecting)
        if (shown) setCurrent(shown.target.id)
      },
      { rootMargin: BAND },
    )
    for (const id of ids.split(',')) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [ids])

  // On a phone the row scrolls sideways: the current word stays in sight. By hand, because
  // scrollIntoView would move the page as well.
  useEffect(() => {
    const list = row.current
    const item = list?.querySelector<HTMLElement>('[aria-current]')
    if (list && item) {
      list.scrollLeft = item.offsetLeft - (list.clientWidth - item.clientWidth) / 2
    }
  }, [current])

  return (
    <nav className={styles.bar} aria-label={t('page.sections')}>
      <ul ref={row}>
        {sections.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className={cx(styles.section, id === current && styles.current)}
              aria-current={id === current || undefined}
              onClick={(event) => {
                // Without a new entry in the history: Back leaves the page, not the section.
                event.preventDefault()
                document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
      {action}
    </nav>
  )
}
