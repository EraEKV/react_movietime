import { useTranslation } from 'react-i18next'
import type { CSSProperties, ReactNode } from 'react'
import { imageUrl } from '../../shared/api/tmdb'
import Avatar from '../../shared/ui/Avatar/Avatar'
import Icon from '../../shared/ui/Icon/Icon'
import { weekdayShort } from '../../utils/calendar'
import styles from './Scenes.module.css'

/** Pictures of TMDB; the titles are in the dictionary. */
const FILMS = {
  dune: { poster: '/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg', wide: '/24Ov8wnusgnzXwjV1eDm0Lzo5da.jpg' },
  blade: { poster: '/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg', wide: '/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg' },
  stellar: { poster: '/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg', wide: '/8sNiAPPYU14PUepFNeSNGUTiHW.jpg' },
  hotel: { poster: '/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg', wide: '/xHDynIimfsgj0ZOs0j5ma8v1vmM.jpg' },
  spider: { poster: '/b0h6oQPbfGIE4xohgl0Y4mAoYVk.jpg', wide: '/kVd3a9YeLGkoeR50jGEXM6EqseS.jpg' },
} as const
type Film = keyof typeof FILMS
const poster = (film: Film) => imageUrl(FILMS[film].poster, 'w342') ?? ''
const wide = (film: Film) => imageUrl(FILMS[film].wide, 'w780') ?? ''
const vars = (values: Record<string, string | number>) => values as CSSProperties

const Waves = () => (
  <span className={styles.waves}>
    <i />
    <i />
    <i />
    <i />
  </span>
)

function Screen({ film, name, className }: { film: Film; name: ReactNode; className?: string }) {
  return (
    <div className={`${styles.screen} ${className ?? ''}`}>
      <img src={wide(film)} alt="" />
      <span className={`${styles.glass} ${styles.who}`}>{name}</span>
      <span className={`${styles.glass} ${styles.playing}`}>
        <Icon name="play" size={18} />
        <span className={styles.line}>
          <i />
        </span>
      </span>
    </div>
  )
}

/** Two people far from each other, one film. */
export function Together() {
  const { t } = useTranslation('welcome')
  return (
    <>
      <Screen
        film="dune"
        className={styles.left}
        name={
          <>
            <Avatar name={t('scene.one')} size={30} />
            {t('scene.oneCity')}
          </>
        }
      />
      <Screen
        film="dune"
        className={styles.right}
        name={
          <>
            <Avatar name={t('scene.two')} size={30} />
            {t('scene.twoCity')}
          </>
        }
      />
      <span className={`${styles.bubble} ${styles.first}`}>{t('scene.wow')}</span>
      <span className={`${styles.bubble} ${styles.second}`}>{t('scene.tea')}</span>
      <span className={`${styles.glass} ${styles.call}`}>
        <Avatar name={t('scene.one')} size={36} />
        <Avatar name={t('scene.two')} size={36} />
        {t('scene.call')}
        <Waves />
      </span>
      <span className={`${styles.glass} ${styles.pause}`}>{t('scene.pause')}</span>
    </>
  )
}

/** An invitation, and the answer to it. */
export function Invitation() {
  const { t } = useTranslation(['welcome', 'home'])
  return (
    <>
      <div className={styles.ticket}>
        <div className={styles.paper}>
          <img src={poster('dune')} alt="" />
          <div>
            <small>Movietime · {t('home:tonight.tickets.session')}</small>
            <b>{t('film.dune')}</b>
            <dl>
              <div>
                <dt>{t('home:tonight.tickets.date')}</dt>
                <dd>{t('scene.today')}</dd>
              </div>
              <div>
                <dt>{t('home:tonight.tickets.time')}</dt>
                <dd>21:00</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className={styles.stub}>
          <small>{t('home:tonight.tickets.film')}</small>
          <b>M·04</b>
          <i />
        </div>
      </div>
      <span className={`${styles.glass} ${styles.sent}`}>
        <Avatar name={t('scene.two')} size={36} />
        {t('scene.ticket')}
      </span>
      <span className={`${styles.glass} ${styles.going}`}>
        <Avatar name={t('scene.one')} size={40} />
        {t('scene.going')}
        <Icon name="check" size={20} />
      </span>
    </>
  )
}

/** x, y, turn, size and delay of each card; the front one is the last. */
const FAN: { film: Film; x: number; y: number; turn: number; size: number; wait: number }[] = [
  { film: 'hotel', x: -170, y: 11, turn: -9, size: 0.74, wait: 0.3 },
  { film: 'spider', x: 170, y: 11, turn: 9, size: 0.74, wait: 0.3 },
  { film: 'stellar', x: -94, y: 5, turn: -5, size: 0.87, wait: 0.15 },
  { film: 'dune', x: 94, y: 5, turn: 5, size: 0.87, wait: 0.15 },
  { film: 'blade', x: 0, y: 0, turn: 0, size: 1, wait: 0 },
]

/** A wish in plain words, how it was understood, and the films. */
export function Mood() {
  const { t } = useTranslation(['welcome', 'home'])
  return (
    <>
      <div className={styles.wish}>
        <span>
          <span>{t('scene.wish')}</span>
        </span>
        <b>{t('home:tonight.find')}</b>
      </div>
      <div className={styles.tokens}>
        {(['shots', 'pair', 'length'] as const).map((name, i) => (
          <span key={name} style={{ animationDelay: `${1.9 + i * 0.12}s` }}>
            {t(`scene.${name}`)}
          </span>
        ))}
      </div>
      <div className={styles.fan}>
        {FAN.map(({ film, x, y, turn, size, wait }) => (
          <img
            key={film}
            src={poster(film)}
            alt=""
            style={vars({
              '--x': `${x}%`,
              '--y': `${y}%`,
              '--r': `${turn}deg`,
              '--s': size,
              '--d': `${wait}s`,
            })}
          />
        ))}
      </div>
    </>
  )
}

const WEEK = [1, 2, 3, 4, 5, 6, 0] as const
const EVENINGS: Partial<Record<number, { film: Film; time: string; place: number }>> = {
  2: { film: 'dune', time: '21:00', place: 0 },
  5: { film: 'blade', time: '20:30', place: 1 },
  6: { film: 'stellar', time: '19:00', place: 2 },
  0: { film: 'hotel', time: '18:00', place: 3 },
}

/** A week with its evenings taken. */
export function Week() {
  const { t } = useTranslation('welcome')
  return (
    <>
      <div className={styles.week}>
        {WEEK.map((day, i) => {
          const evening = EVENINGS[day]
          return (
            <div
              key={day}
              className={i < 4 ? styles.wideOnly : undefined}
              style={vars({ '--d': i })}
            >
              <span>{weekdayShort(day)}</span>
              <b>{4 + i}</b>
              {evening && (
                <div className={styles.evening} style={vars({ '--d': evening.place })}>
                  <img src={poster(evening.film)} alt="" />
                  <span>
                    <b>{evening.time}</b>
                    {t(`film.${evening.film}`)}
                  </span>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <span className={`${styles.glass} ${styles.calendar}`}>
        <Icon name="calendar" size={22} />
        {t('scene.calendar')}
      </span>
    </>
  )
}

/** The phone chooses, the TV plays. */
export function Tv() {
  const { t } = useTranslation(['welcome', 'tv'])
  return (
    <>
      <div className={styles.tv}>
        <div className={styles.code}>
          <Icon name="tv" size={96} />
          <span>
            <small>{t('scene.code')}</small>
            <b>K7M4</b>
          </span>
        </div>
        <div className={styles.film}>
          <img src={wide('stellar')} alt="" />
          <b>{t('film.stellar')}</b>
          <span className={`${styles.glass} ${styles.playing}`}>
            <span className={styles.line}>
              <i />
            </span>
          </span>
        </div>
      </div>
      <span className={styles.leg} />
      <div className={styles.phone}>
        <img src={poster('stellar')} alt="" />
        <b>{t('tv:button.label')}</b>
      </div>
    </>
  )
}
