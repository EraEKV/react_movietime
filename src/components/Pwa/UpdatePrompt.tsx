import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useTranslation } from 'react-i18next'
import { useTimedState } from '../../shared/hooks/useTimedState'
import Toast from '../../shared/ui/Toast/Toast'

const OFFLINE_MS = 5000
/** Longer: it has a button. Missing it is fine, the next opening gets the new version. */
const UPDATED_MS = 10_000

/**
 * Registers the service worker and tells the user when a new version has arrived. The worker
 * takes over by itself (src/sw.ts), so the next opening shows the new version in any case; the
 * open page is reloaded only by the user, who may be watching or typing.
 */
export default function UpdatePrompt() {
  const { t } = useTranslation()
  const {
    offlineReady: [offlineReady, setOfflineReady],
  } = useRegisterSW({
    // Without this the plugin reloads the page by itself when an update comes to a long-open tab.
    onNeedReload() {},
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => void registration.update().catch(() => undefined)
      // A long-open tab never navigates, so ask for a new worker once an hour.
      setInterval(check, 60 * 60 * 1000)
      // Safari checks for a new worker rarely, and an installed app is mostly resumed, not
      // opened: ask whenever the app comes back to the screen.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    const timerId = setTimeout(() => setOfflineReady(false), OFFLINE_MS)
    return () => clearTimeout(timerId)
  }, [offlineReady, setOfflineReady])

  const [updated, showUpdated] = useTimedState<true>(UPDATED_MS)
  useEffect(() => {
    const workers = navigator.serviceWorker
    // On the first visit a worker takes over too, but that is not an update.
    if (!workers?.controller) return
    const onChange = () => showUpdated(true)
    workers.addEventListener('controllerchange', onChange)
    return () => workers.removeEventListener('controllerchange', onChange)
  }, [showUpdated])

  if (updated) {
    return (
      <Toast icon="refresh" actionLabel={t('pwa.reload')} onAction={() => window.location.reload()}>
        {t('pwa.updateReady')}
      </Toast>
    )
  }
  if (offlineReady) {
    return (
      <Toast icon="check" actionLabel={t('actions.close')} onAction={() => setOfflineReady(false)}>
        {t('pwa.offlineReady')}
      </Toast>
    )
  }
  return null
}
