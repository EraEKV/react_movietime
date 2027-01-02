import { useTranslation } from 'react-i18next'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import styles from '../components/auth/AuthLayout.module.css'
import AuthModes from '../components/auth/AuthModes'
import ForgotPasswordDialog, { ResetForm } from '../components/auth/ForgotPasswordDialog'
import GoogleButton from '../components/auth/GoogleButton'
import Banner from '../shared/ui/Banner/Banner'
import Button from '../shared/ui/Button/Button'
import TextField from '../shared/ui/TextField/TextField'
import { useAuth } from '../hooks/useAuth'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import { useForm } from '../shared/hooks/useForm'
import { errorField } from '../utils/firebaseErrors'
import { validateEmail, validatePassword } from '../shared/lib/validation'

export default function LoginPage() {
  const { t } = useTranslation('auth')
  const { search } = useLocation()
  const { signIn, pending, error, clearError } = useAuth()
  const newDesign = useNewDesign()
  const [resetOpen, setResetOpen] = useState(false)
  const form = useForm({ email: '', password: '' }, (v) => ({
    email: validateEmail(v.email),
    password: validatePassword(v.password),
  }))

  // Cleanup on unmount: an error from this page shouldn't greet the user on the next one.
  useEffect(() => clearError, [clearError])

  // A server error goes under the field it's about, otherwise into the banner.
  const serverField = error ? errorField(error.code) : null
  const fieldError = (field: 'email' | 'password') =>
    form.errors[field] ?? (serverField === field ? error?.message : null)

  function change(field: 'email' | 'password', value: string) {
    form.setValue(field, value)
    if (error) clearError()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form.trySubmit()) return
    // On success GuestRoute sees the user and redirects; nothing to do here.
    await signIn(form.values.email, form.values.password)
  }

  // The new design asks for the address right here, in the place of the form.
  if (newDesign && resetOpen) {
    return (
      <>
        <title>{t('login.pageTitle')}</title>
        <div className={styles.heading}>
          <h1 className={styles.title}>{t('seat.resetTitle')}</h1>
        </div>
        <ResetForm initialEmail={form.values.email} onClose={() => setResetOpen(false)} />
        <Button variant="ghost" icon="chevron-left" onClick={() => setResetOpen(false)}>
          {t('reset.back')}
        </Button>
      </>
    )
  }

  return (
    <>
      <title>{t('login.pageTitle')}</title>
      <div className={styles.heading}>
        <h1 className={styles.title}>{t('login.title')}</h1>
        <p className={styles.subtitle}>{t(newDesign ? 'seat.loginNote' : 'login.subtitle')}</p>
      </div>
      {newDesign && <AuthModes />}

      {error && !serverField && <Banner tone="warning">{error.message}</Banner>}

      <GoogleButton />
      <div className={styles.divider}>{t('orEmail')}</div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextField
          label={t('email')}
          type="email"
          value={form.values.email}
          onChange={(value) => change('email', value)}
          onBlur={() => form.blur('email')}
          error={fieldError('email')}
          autoComplete="email"
          placeholder={t('emailPlaceholder')}
          icon={newDesign ? 'mail' : undefined}
        />
        <div className={styles.passwordGroup}>
          <TextField
            label={t('password')}
            type="password"
            value={form.values.password}
            onChange={(value) => change('password', value)}
            onBlur={() => form.blur('password')}
            error={fieldError('password')}
            autoComplete="current-password"
          />
          <button
            type="button"
            className={`${styles.link} ${styles.forgot}`}
            onClick={() => setResetOpen(true)}
          >
            {t('login.forgot')}
          </button>
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          loading={pending === 'email'}
          disabled={pending !== null}
        >
          {t('login.submit')}
        </Button>
      </form>

      {!newDesign && (
        <p className={styles.footer}>
          {t('login.newHere')}
          {/* Keeps ?redirect= so signing up also returns the user where they were going. */}
          <Link to={`/signup${search}`} className={styles.link}>
            {t('login.create')}
          </Link>
        </p>
      )}

      <ForgotPasswordDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        initialEmail={form.values.email}
      />
    </>
  )
}
