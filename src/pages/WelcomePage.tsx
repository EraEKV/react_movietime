import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import LanguageMenu from '../components/Layout/LanguageMenu'
import { SCENES } from '../components/Welcome/order'
import styles from '../components/Welcome/Welcome.module.css'
import { useAuth } from '../hooks/useAuth'
import { buttonClass } from '../shared/ui/Button/variants'
import Button from '../shared/ui/Button/Button'
import Logo from '../shared/ui/Logo/Logo'
import { track } from '../services/analytics'
import { markIntroSeen } from '../storage/introStorage'

const SWIPE_PX = 50

/**
 * /welcome: what Movietime is for, in five short scenes. Home sends here whoever opens it for
 * the first time without an account; the About page leads here too. Any way out counts as seen.
 */
export default function WelcomePage() {
  const { t } = useTranslation(['welcome', 'common'])
  const navigate = useNavigate()
  const { user } = useAuth()
  const [step, setStep] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const last = step === SCENES.length - 1
  const { id, tint, Scene } = SCENES[step] ?? SCENES[0]

  const go = (to: number) => setStep(Math.min(SCENES.length - 1, Math.max(0, to)))
  function finish() {
    markIntroSeen()
    track(last ? 'intro_done' : 'intro_skip')
    void navigate('/', { replace: true })
  }

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setStep((now) => Math.min(SCENES.length - 1, now + 1))
      if (event.key === 'ArrowLeft') setStep((now) => Math.max(0, now - 1))
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])

  function handleTouchEnd(event: TouchEvent) {
    const end = event.changedTouches[0]
    const start = touch.current
    touch.current = null
    if (!start || !end) return
    const x = end.clientX - start.x
    if (Math.abs(x) > SWIPE_PX && Math.abs(x) > Math.abs(end.clientY - start.y)) {
      go(step + (x < 0 ? 1 : -1))
    }
  }

  return (
    <div
      className={styles.welcome}
      style={{ backgroundColor: tint }}
      data-on-cover
      onTouchStart={(event) => {
        const start = event.touches[0]
        touch.current = start ? { x: start.clientX, y: start.clientY } : null
      }}
      onTouchEnd={handleTouchEnd}
    >
      <title>{t('pageTitle')}</title>
      <header className={styles.header}>
        <Logo />
        <LanguageMenu />
        {!user && (
          <Link to="/login" className={buttonClass('ghost', 'md')} onClick={markIntroSeen}>
            {t('common:auth.signIn')}
          </Link>
        )}
        {!last && (
          <Button variant="ghost" onClick={finish}>
            {t('skip')}
          </Button>
        )}
      </header>

      <main className={styles.main}>
        {/* The key starts the animation over. */}
        <div key={id} className={styles.stage} aria-hidden="true">
          <Scene />
        </div>
        <div className={styles.text} aria-live="polite">
          <h1>{t(`${id}.title`)}</h1>
          <p>{t(`${id}.text`)}</p>
        </div>
        <div className={styles.controls}>
          {step > 0 && (
            <Button size="lg" onClick={() => go(step - 1)}>
              {t('common:actions.back')}
            </Button>
          )}
          <span className={styles.dots}>
            {SCENES.map((scene, i) => (
              <button
                key={scene.id}
                type="button"
                aria-label={t('step', { number: i + 1, total: SCENES.length })}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => go(i)}
              />
            ))}
          </span>
          <Button variant="primary" size="lg" onClick={last ? finish : () => go(step + 1)}>
            {t(last ? (user ? 'start' : 'startGuest') : 'next')}
          </Button>
        </div>
      </main>
    </div>
  )
}
