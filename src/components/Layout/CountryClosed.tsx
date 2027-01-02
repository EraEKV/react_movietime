import { useTranslation } from 'react-i18next'
import styles from '../../pages/SystemPage.module.css'

/** Takes the place of the whole app in a country the site is closed to. */
export default function CountryClosed() {
  const { t } = useTranslation()
  return (
    <main className={styles.page} aria-labelledby="country-closed-title">
      <h1 id="country-closed-title" className={styles.title}>
        {t('countryClosed.title')}
      </h1>
      <p className={styles.text}>{t('countryClosed.text')}</p>
    </main>
  )
}
