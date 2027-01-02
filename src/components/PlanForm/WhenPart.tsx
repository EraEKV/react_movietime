import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { usePlanDraft } from '../../hooks/usePlanDraft'
import Button from '../../shared/ui/Button/Button'
import SelectField from '../../shared/ui/SelectField/SelectField'
import type { ScheduleOptions, Weekday } from '../../types/plan'
import {
  addDays,
  formatDay,
  relativeDay,
  WEEK_ORDER,
  weekdayLong,
  weekdayShort,
} from '../../utils/calendar'
import { timeOptions } from '../../utils/planner'
import DatePicker from '../DatePicker/DatePicker'
import Choice from './Choice'
import styles from './PlanForm.module.css'

type Draft = ReturnType<typeof usePlanDraft>

const TIMES = ['19:00', '20:00', '21:00', '22:00']
const PER_EVENING = [1, 2, 3, 4, 5, 6]
const DAYS_OFFERED = 6

/** Part 2: the evenings. One film needs a day; anything longer needs weekdays. */
export default function WhenPart({ draft }: { draft: Draft }) {
  return draft.kind === 'movie' && (draft.isMovie || !draft.pick) ? (
    <OneEvening draft={draft} />
  ) : (
    <Evenings draft={draft} />
  )
}

function OneEvening({ draft }: { draft: Draft }) {
  const { t } = useTranslation('planner')
  const { today, movieDate, movieTime } = draft
  const near = Array.from({ length: DAYS_OFFERED }, (_, i) => addDays(today, i))
  const [calendar, setCalendar] = useState(!near.includes(movieDate))
  const [own, setOwn] = useState(!TIMES.includes(movieTime))
  return (
    <div className={styles.stack}>
      <div className={styles.choices} role="group" aria-label={t('movie.date')}>
        {near.map((day, i) => (
          <Choice
            key={day}
            on={!calendar && day === movieDate}
            onClick={() => {
              setCalendar(false)
              draft.setMovieDate(day)
            }}
          >
            {i < 2 ? relativeDay(day, today) : formatDay(day, { weekday: 'short', day: 'numeric' })}
          </Choice>
        ))}
        <Choice on={calendar} onClick={() => setCalendar(!calendar)}>
          {t('one.otherDay')}
        </Choice>
      </div>
      {calendar && (
        <DatePicker
          label={t('movie.date')}
          value={movieDate}
          onChange={draft.setMovieDate}
          today={today}
          min={today}
        />
      )}
      <Times
        value={movieTime}
        onChange={draft.setMovieTime}
        own={own}
        onOwn={setOwn}
        label={t('schedule.time')}
      />
      {own && (
        <SelectField
          label={t('schedule.time')}
          value={movieTime}
          options={timeOptions(movieTime)}
          onChange={draft.setMovieTime}
        />
      )}
    </div>
  )
}

function Evenings({ draft }: { draft: Draft }) {
  const { t } = useTranslation('planner')
  const { options, setOptions, today } = draft
  const [own, setOwn] = useState(!TIMES.includes(options.time) || options.times !== undefined)
  const [calendar, setCalendar] = useState(false)
  const set = (changes: Partial<ScheduleOptions>) => setOptions({ ...options, ...changes })
  const days = WEEK_ORDER.filter((day) => options.weekdays.includes(day))

  function toggleDay(day: Weekday) {
    const { [day]: _, ...times } = options.times ?? {}
    const on = options.weekdays.includes(day)
    set({
      weekdays: on
        ? options.weekdays.filter((other) => other !== day)
        : [...options.weekdays, day].toSorted(),
      // A day that leaves takes its own time with it.
      ...(on && { times: Object.keys(times).length > 0 ? times : undefined }),
    })
  }

  function setDayTime(day: Weekday, time: string) {
    const { [day]: _, ...rest } = options.times ?? {}
    const times = time === options.time ? rest : { ...rest, [day]: time }
    set({ times: Object.keys(times).length > 0 ? times : undefined })
  }

  return (
    <div className={styles.stack}>
      <div className={styles.days} role="group" aria-label={t('schedule.watchOn')}>
        {WEEK_ORDER.map((day) => (
          <Choice
            key={day}
            on={options.weekdays.includes(day)}
            onClick={() => toggleDay(day)}
            label={weekdayLong(day)}
            className={styles.day}
          >
            {weekdayShort(day)}
          </Choice>
        ))}
      </div>
      {days.length === 0 && (
        <p className={styles.error} role="alert">
          {t('problem.weekdays')}
        </p>
      )}
      <Times
        value={options.time}
        onChange={(time) => set({ time, times: undefined })}
        own={own}
        onOwn={(on) => {
          setOwn(on)
          if (!on) set({ times: undefined })
        }}
        label={t('schedule.time')}
      />
      {own && (
        <div className={styles.dayTimes}>
          {days.map((day) => (
            <SelectField
              key={day}
              label={weekdayLong(day)}
              value={options.times?.[day] ?? options.time}
              options={timeOptions(options.times?.[day] ?? options.time)}
              onChange={(time) => setDayTime(day, time)}
            />
          ))}
        </div>
      )}
      {!draft.isList && draft.kind !== 'list' && (
        <div className={styles.line} role="group" aria-label={t('one.perEvening')}>
          <span>{t('one.perEvening')}</span>
          <div className={styles.numbers}>
            {PER_EVENING.map((n) => (
              <Choice
                key={n}
                on={options.perSession === n}
                onClick={() => set({ perSession: n })}
                className={styles.number}
              >
                {n}
              </Choice>
            ))}
          </div>
        </div>
      )}
      <div className={styles.line}>
        <span>{t('one.firstEvening')}</span>
        <Button icon="calendar" aria-expanded={calendar} onClick={() => setCalendar(!calendar)}>
          {relativeDay(options.startDate, today)}
        </Button>
      </div>
      {calendar && (
        <DatePicker
          label={t('schedule.startDate')}
          value={options.startDate}
          onChange={(startDate) => {
            set({ startDate })
            setCalendar(false)
          }}
          today={today}
          min={today}
        />
      )}
    </div>
  )
}

interface TimesProps {
  value: string
  onChange: (time: string) => void
  own: boolean
  onOwn: (on: boolean) => void
  label: string
}

function Times({ value, onChange, own, onOwn, label }: TimesProps) {
  const { t } = useTranslation('planner')
  return (
    <div className={styles.choices} role="group" aria-label={label}>
      {TIMES.map((time) => (
        <Choice
          key={time}
          on={!own && time === value}
          onClick={() => {
            onOwn(false)
            onChange(time)
          }}
        >
          {time}
        </Choice>
      ))}
      <Choice on={own} onClick={() => onOwn(!own)}>
        {t('one.ownTime')}
      </Choice>
    </div>
  )
}
