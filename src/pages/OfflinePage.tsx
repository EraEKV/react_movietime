import { useTranslation } from 'react-i18next'
import SystemTicket from '../components/Layout/SystemTicket'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'

/**
 * Shown when a page can't be reached without a network. The PWA phase makes the service
 * worker serve this route as the navigation fallback; until then it is reachable directly.
 */
export default function OfflinePage() {
  const { t } = useTranslation()
  const actions = (
    <>
      {/* A full reload asks the network again, which is what "retry" means here. */}
      <Button variant="primary" icon="refresh" onClick={() => window.location.reload()}>
        {t('offline.retry')}
      </Button>
      <ButtonLink to="/library" icon="bookmark">
        {t('notFound.library')}
      </ButtonLink>
    </>
  )

  return (
    <>
      <title>{t('offline.pageTitle')}</title>
      <SystemTicket
        kind="offline"
        title={t('offline.title')}
        text={t('offline.text')}
        actions={actions}
      />
    </>
  )
}
