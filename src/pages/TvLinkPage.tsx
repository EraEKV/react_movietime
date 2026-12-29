import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { track } from '../services/analytics'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import TextField from '../shared/ui/TextField/TextField'
import { offlineMessage } from '../utils/listErrors'
import { formatTvCode, parseTvCode } from '../utils/tv'
import styles from './SettingsPage.module.css'

/** /tv/link, on the phone: the TV's QR code opens it with the code filled in. */
export default function TvLinkPage() {
  const { t } = useTranslation('tv')
  const { user } = useAuth()
  const [params] = useSearchParams()
  const scanned = parseTvCode(params.get('code') ?? '')
  const [input, setInput] = useState(scanned ? formatTvCode(scanned) : '')
  const [error, setError] = useState<string | null>(null)
  const [state, setState] = useState<'form' | 'busy' | 'done'>('form')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const code = parseTvCode(input)
    if (!code) return setError(t('phone.invalid'))
    // Offline the write would wait in a queue and the page would seem stuck.
    if (!navigator.onLine) return setError(offlineMessage())
    if (!user) return
    setState('busy')
    setError(null)
    try {
      const { linkTv } = await import('../services/tvService')
      await linkTv(user.uid, code)
      setState('done')
      track('tv_linked')
    } catch {
      setError(t('phone.failed'))
      setState('form')
    }
  }

  return (
    <section className={styles.page} aria-labelledby="tv-link-title">
      <title>{t('phone.pageTitle')}</title>
      <h1 id="tv-link-title" className={styles.title}>
        {t('phone.title')}
      </h1>
      {state === 'done' ? (
        <>
          <div role="status">
            <Banner icon="check">{t('phone.done')}</Banner>
          </div>
          <div className={styles.actions}>
            <ButtonLink to="/movies" variant="primary" icon="compass">
              {t('phone.choose')}
            </ButtonLink>
          </div>
        </>
      ) : (
        <form className={styles.section} onSubmit={(event) => void handleSubmit(event)} noValidate>
          <TextField
            label={t('phone.code')}
            value={input}
            onChange={(value) => {
              setInput(value)
              setError(null)
            }}
            placeholder="ABCD-2345"
            hint={t('phone.hint', { address: `${window.location.host}/tv` })}
            error={error}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
          <div className={styles.actions}>
            <Button type="submit" variant="primary" icon="tv" loading={state === 'busy'}>
              {t('phone.submit')}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
