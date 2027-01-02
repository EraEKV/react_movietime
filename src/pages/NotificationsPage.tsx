import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import NotificationCard from '../components/Notifications/NotificationCard'
import styles from '../components/Notifications/NotificationCard.module.css'
import { useNotifications } from '../hooks/useNotifications'
import { buttonClass } from '../shared/ui/Button/variants'
import Button from '../shared/ui/Button/Button'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import EmptyState from '../shared/ui/EmptyState/EmptyState'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import Icon from '../shared/ui/Icon/Icon'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import type { AppNotification } from '../types/notifications'

/** /notifications: what is new, then what has been read. The bell shows the same list. */
export default function NotificationsPage() {
  const { t } = useTranslation(['notifications', 'common'])
  const { status, items, unread, retry, markRead, markAllRead, decline } = useNotifications()
  const [error, setError] = useState<string | null>(null)

  function run(action: Promise<unknown>) {
    setError(null)
    action.catch(() => setError(navigator.onLine ? t('error') : t('offline')))
  }

  const list = (shown: AppNotification[]) => (
    <ul className={styles.list}>
      {shown.map((item) => (
        <NotificationCard
          key={item.id}
          item={item}
          run={run}
          onOpen={() => !item.read && run(markRead(item.id))}
          onMarkRead={() => (item.read ? Promise.resolve() : markRead(item.id))}
          onDismiss={() => decline(item)}
        />
      ))}
    </ul>
  )
  const fresh = items.filter((item) => !item.read)
  const older = items.filter((item) => item.read)

  return (
    <div className={styles.page}>
      <title>{t('page.pageTitle')}</title>
      <header className={styles.header}>
        <h1>{t('title')}</h1>
        {unread > 0 && (
          <Button icon="check" onClick={() => run(markAllRead())}>
            {t('page.allRead')}
          </Button>
        )}
        <ButtonLink
          to="/profile/settings"
          className={buttonClass('secondary', 'md', { iconOnly: true })}
          aria-label={t('common:nav.settings')}
        >
          <Icon name="settings" size={20} />
        </ButtonLink>
      </header>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {status === 'error' ? (
        <ErrorState headingLevel="h2" title={t('loadError')} onRetry={retry} />
      ) : status !== 'success' ? (
        <>
          <Skeleton height={104} radius="lg" />
          <Skeleton height={104} radius="lg" />
        </>
      ) : items.length === 0 ? (
        <EmptyState icon="bell" headingLevel="h2" title={t('empty')} body={t('emptyHint')} />
      ) : (
        <>
          {fresh.length > 0 && (
            <section>
              <h2>{t('page.new')}</h2>
              {list(fresh)}
            </section>
          )}
          {older.length > 0 && (
            <section>
              <h2>{t('page.older')}</h2>
              {list(older)}
            </section>
          )}
        </>
      )}
    </div>
  )
}
