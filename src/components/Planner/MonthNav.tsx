import { useTranslation } from 'react-i18next'
import Button from '../../shared/ui/Button/Button'
import IconButton from '../../shared/ui/IconButton/IconButton'
import { formatMonth, monthOf, shiftMonth, type MonthRef } from '../../utils/calendar'
import styles from './MonthNav.module.css'

interface MonthNavProps {
  month: MonthRef
  today: string
  onChange: (month: MonthRef) => void
}

/** "‹ January 2027 ›" and a way back to the current month, above a calendar. */
export default function MonthNav({ month, today, onChange }: MonthNavProps) {
  const { t } = useTranslation(['planner', 'common'])
  return (
    <div className={styles.monthNav}>
      <div className={styles.monthSwitch}>
        <IconButton
          icon="chevron-left"
          label={t('common:calendar.previousMonth')}
          onClick={() => onChange(shiftMonth(month, -1))}
        />
        <h2 className={styles.month} aria-live="polite">
          {formatMonth(month)}
        </h2>
        <IconButton
          icon="chevron-right"
          label={t('common:calendar.nextMonth')}
          onClick={() => onChange(shiftMonth(month, 1))}
        />
      </div>
      <Button size="sm" onClick={() => onChange(monthOf(today))}>
        {t('today')}
      </Button>
    </div>
  )
}
