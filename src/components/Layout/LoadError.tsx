import { useTranslation } from 'react-i18next'
import { useOnlineStatus } from '../../shared/hooks/useOnlineStatus'
import Button from '../../shared/ui/Button/Button'
import SystemTicket from './SystemTicket'

/**
 * What the page area shows instead of a black screen when a page could not be drawn: no
 * network (the same card as the offline page), a page file that a deploy has replaced, or
 * any other error. Reloading is the way out in all three cases.
 */
export default function LoadError({ stale }: { stale: boolean }) {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  const [title, text] = !online
    ? [t('offline.title'), t('offline.text')]
    : stale
      ? [t('loadError.title'), t('loadError.text')]
      : [t('states.errorTitle'), t('states.errorBody')]
  const reload = (
    <Button variant="primary" icon="refresh" onClick={() => window.location.reload()}>
      {online && stale ? t('loadError.reload') : t('offline.retry')}
    </Button>
  )

  return (
    <SystemTicket
      alert
      kind={!online ? 'offline' : stale ? 'update' : 'error'}
      title={title}
      text={text}
      actions={reload}
    />
  )
}
