import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLivePeople } from '../../hooks/useLivePeople'
import { cx } from '../../shared/lib/cx'
import Avatar from '../../shared/ui/Avatar/Avatar'
import Button from '../../shared/ui/Button/Button'
import type { Plan, PlanRole } from '../../types/plan'
import type { Member } from '../../types/sharing'
import { formatDay } from '../../utils/calendar'
import { planProgress, scheduleLabel, unitWord } from '../../utils/planner'
import { isVisitor } from '../../utils/sharing'
import styles from './PlanAside.module.css'

interface PlanAsideProps {
  plan: Plan
  role: PlanRole
  /** The uid of the person who looks. */
  ownUid: string | null
  members: Member[]
  onInvite?: () => void
  /** Share, export, delete or leave. */
  actions: ReactNode
}

/** Beside the evenings: how far the plan is, who watches, and what can be done with it. */
export default function PlanAside(props: PlanAsideProps) {
  const { plan, role, ownUid, members, onInvite, actions } = props
  const { t } = useTranslation(['planner', 'common'])
  const online = useLivePeople()
  const progress = planProgress(plan)
  const percent = Math.round(progress * 100)
  const people = [
    { key: plan.ownerUid, name: plan.ownerName, text: t('aside.owner') },
    ...members.map((member) => ({
      key: member.email,
      name: member.name,
      text: t(member.role === 'editor' ? 'aside.editor' : 'aside.viewer'),
    })),
  ]
  return (
    <aside className={styles.aside}>
      <section className={cx(styles.box, styles.progress)} aria-label={t('plan.progress')}>
        <span
          className={styles.ring}
          style={{ '--done': `${progress * 360}deg` } as React.CSSProperties}
          role="progressbar"
          aria-label={t('plan.progress')}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <b>{percent}%</b>
        </span>
        <div>
          <b>{t('aside.done', { done: plan.doneUnits, total: unitWord(plan, plan.totalUnits) })}</b>
          {plan.endDate && (
            <span>
              {t('aside.last', { day: formatDay(plan.endDate, { month: 'long', day: 'numeric' }) })}
            </span>
          )}
          <span>{scheduleLabel(plan.options)}</span>
        </div>
      </section>

      {!isVisitor(role) && (
        <section className={styles.box} aria-labelledby="plan-people">
          <header>
            <h2 id="plan-people">{t('aside.together')}</h2>
            {onInvite && (
              <Button icon="plus" onClick={onInvite}>
                {t('week.invite')}
              </Button>
            )}
          </header>
          <ul className={styles.people}>
            {people.map((person) => (
              <li key={person.key}>
                <span className={cx(styles.face, online?.[person.key]?.online && styles.online)}>
                  <Avatar name={person.name} size={40} />
                </span>
                <span>
                  <b>{person.key === ownUid ? t('aside.you') : person.name}</b>
                  <span>{person.text}</span>
                </span>
              </li>
            ))}
          </ul>
          {members.length === 0 && role === 'owner' && (
            <p className={styles.alone}>{t('aside.alone')}</p>
          )}
        </section>
      )}

      <div className={cx(styles.box, styles.actions)}>{actions}</div>
    </aside>
  )
}
