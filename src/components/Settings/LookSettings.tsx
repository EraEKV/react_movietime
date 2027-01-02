import { useTranslation } from 'react-i18next'
import { useTitleBackdrop } from '../../hooks/useTitleBackdrop'
import { useLibrary } from '../../hooks/useLibrary'
import { useLook } from '../../shared/hooks/useLook'
import { imageUrl } from '../../shared/api/tmdb'
import { LOOKS, setLook, type Look } from '../../shared/lib/look'
import Icon from '../../shared/ui/Icon/Icon'
import Switch from '../../shared/ui/Switch/Switch'
import styles from './LookSettings.module.css'

/** Shown when the library is empty. */
const SAMPLE = { mediaType: 'movie', tmdbId: 157336, title: 'Interstellar' } as const

/** Glass, colour and grain of the new design, with a picture that shows every change at once. */
export default function LookSettings() {
  const { t } = useTranslation(['profile', 'catalog', 'home'])
  const { entries, status } = useLibrary()
  const title = entries.find((entry) => entry.status === 'completed') ?? SAMPLE
  const backdrop = useTitleBackdrop(status === 'loading' ? null : title)
  const src = imageUrl(backdrop, 'w780')
  return (
    <div className={styles.look}>
      <div className={styles.switches}>
        {LOOKS.map((look) => (
          <LookSwitch key={look} look={look} />
        ))}
        <p>{t('look.system')}</p>
      </div>
      <div className={styles.preview} aria-hidden="true" data-on-cover>
        {src && <img src={src} alt="" />}
        <b>{title.title}</b>
        <span className={styles.row}>
          <span className={styles.main}>{t('home:tonight.together')}</span>
          <span className={styles.glass}>
            <Icon name="bookmark" size={18} />
            {t('home:tonight.save')}
          </span>
        </span>
        <span className={styles.bar}>
          <i>{t('catalog:details.trailer')}</i>
          <i>{t('catalog:page.cast')}</i>
          <i>{t('catalog:page.friends')}</i>
        </span>
      </div>
    </div>
  )
}

function LookSwitch({ look }: { look: Look }) {
  const { t } = useTranslation('profile')
  return (
    <Switch
      label={t(`look.${look}`)}
      description={t(`look.${look}Note`)}
      checked={useLook(look)}
      onChange={(on) => setLook(look, on)}
    />
  )
}
