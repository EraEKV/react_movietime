import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import {
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts'
import { formatNumber } from '../../shared/lib/format'
import { ratingStep } from '../../shared/lib/rating'
import type { Bar } from '../../utils/stats'
import { prefersReducedMotion } from '../Dashboard/chartTheme'
import styles from './NewStats.module.css'

// Every chart here is a picture of numbers that are also written out: as links, as a legend, or
// in a list for a screen reader.

const RADAR_HEIGHT = 300

interface CornerProps {
  x?: number | string
  y?: number | string
  textAnchor?: 'start' | 'middle' | 'end' | 'inherit'
  index?: number
}

/** Genres as a web. The name in every corner leads to the library with this genre. */
export function Taste({ genres }: { genres: Bar[] }) {
  const { t } = useTranslation('dashboard')
  const corner = ({ x, y, textAnchor, index = 0 }: CornerProps) => {
    const genre = genres[index]
    if (!genre) return <g />
    return (
      <Link
        to={`/library?genre=${genre.value}`}
        className={styles.corner}
        aria-label={t('chart.bar', { label: genre.label, count: genre.count })}
      >
        <text x={x} y={y} dy={4} textAnchor={textAnchor}>
          {genre.label} <tspan>{genre.count}</tspan>
        </text>
      </Link>
    )
  }
  return (
    <div className={styles.taste}>
      <ResponsiveContainer
        width="100%"
        height={RADAR_HEIGHT}
        initialDimension={{ width: 480, height: RADAR_HEIGHT }}
      >
        <RadarChart data={genres} outerRadius="66%" accessibilityLayer={false}>
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis dataKey="label" tick={corner} />
          <Radar
            dataKey="count"
            stroke="var(--chart-4)"
            strokeWidth={2.5}
            fill="var(--chart-4)"
            fillOpacity={0.45}
            dot={{ r: 4, fill: 'var(--chart-4)', fillOpacity: 1 }}
            isAnimationActive={!prefersReducedMotion()}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** How many titles got each score, in the colours of the ratings. */
export function Scores({ counts }: { counts: { score: number; count: number }[] }) {
  const { t } = useTranslation('dashboard')
  const max = Math.max(1, ...counts.map((item) => item.count))
  return (
    <ul className={styles.scores}>
      {counts.map(({ score, count }) => (
        <li
          key={score}
          data-step={ratingStep(score)}
          aria-label={t('stats.scoreOf', { score, count })}
          style={{ '--share': count / max } as CSSProperties}
        >
          <b>{count > 0 ? count : ''}</b>
          <i />
          <span>{score}</span>
        </li>
      ))}
    </ul>
  )
}

const HALF = { width: 240, height: 130 }

/** Films and series as a half circle. */
export function Halves({ parts }: { parts: (Bar & { color: string; to: string })[] }) {
  const total = parts.reduce((sum, part) => sum + part.count, 0)
  return (
    <>
      <div className={styles.half} aria-hidden="true">
        <PieChart {...HALF} accessibilityLayer={false}>
          <Pie
            data={parts.filter((part) => part.count > 0)}
            dataKey="count"
            cx="50%"
            cy={120}
            startAngle={180}
            endAngle={0}
            innerRadius={74}
            outerRadius={112}
            paddingAngle={3}
            stroke="none"
            isAnimationActive={!prefersReducedMotion()}
          >
            {parts
              .filter((part) => part.count > 0)
              .map((part) => (
                <Cell key={part.value} fill={part.color} />
              ))}
          </Pie>
        </PieChart>
        <b>{formatNumber(total)}</b>
      </div>
      <ul className={styles.legend}>
        {parts.map((part) => (
          <li key={part.value}>
            <Link to={part.to} style={{ '--swatch': part.color } as CSSProperties}>
              {part.label} <b>{part.count}</b>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

const BUBBLE = { min: 10, max: 42 }

/** Weekdays as circles: the area of a circle is the number of sessions. */
export function Days({ days }: { days: { value: string; label: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((day) => day.count))
  return (
    <ul className={styles.days}>
      {days.map((day) => {
        const size = Math.max(BUBBLE.min, Math.sqrt(day.count / max) * BUBBLE.max)
        const inside = size > 26
        return (
          <li key={day.value} data-best={day.count === max || undefined}>
            <span>
              {day.count > 0 && (
                <i style={{ width: size, height: size }}>{inside ? day.count : ''}</i>
              )}
              {day.count > 0 && !inside && <b>{day.count}</b>}
              {day.count === 0 && <b>0</b>}
            </span>
            {day.label}
          </li>
        )
      })}
    </ul>
  )
}

const RING = { size: 148, width: 12, gap: 5 }
const RING_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)']

/** Friends as rings: the whole circle is every watched evening. */
export function Company({
  people,
  total,
}: {
  people: { name: string; count: number }[]
  total: number
}) {
  return (
    <div className={styles.company}>
      <svg width={RING.size} height={RING.size} aria-hidden="true">
        {RING_COLORS.map((color, i) => (
          <Ring
            key={color}
            radius={RING.size / 2 - RING.width / 2 - i * (RING.width + RING.gap)}
            center={RING.size / 2}
            width={RING.width}
            share={(people[i]?.count ?? 0) / Math.max(1, total)}
            color={color}
          />
        ))}
      </svg>
      <ul>
        {people.map((person, i) => (
          <li key={person.name} style={{ '--swatch': RING_COLORS[i] } as CSSProperties}>
            {person.name} <b>{person.count}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface RingProps {
  radius: number
  center: number
  width: number
  share: number
  color: string
}

/** A track and how much of it is done, from the top clockwise. */
export function Ring({ radius, center, width, share, color }: RingProps) {
  const length = 2 * Math.PI * radius
  const circle = { cx: center, cy: center, r: radius, fill: 'none', strokeWidth: width }
  return (
    <>
      <circle {...circle} stroke="var(--surface-hover)" />
      {share > 0 && (
        <circle
          {...circle}
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={`${length * Math.min(1, share)} ${length}`}
          transform={`rotate(-90 ${center} ${center})`}
        />
      )}
    </>
  )
}
