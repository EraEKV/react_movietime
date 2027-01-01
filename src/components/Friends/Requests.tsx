import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriendActions } from '../../hooks/useFriends'
import { relativeTime } from '../../shared/lib/relativeTime'
import Button from '../../shared/ui/Button/Button'
import SectionHeader from '../../shared/ui/SectionHeader/SectionHeader'
import type { FriendRequest, PersonCard } from '../../types/friends'
import { friendErrorMessage } from '../../utils/friends'
import FriendAvatar from './FriendAvatar'
import styles from './Friends.module.css'

interface RequestsProps {
  incoming: FriendRequest[]
  outgoing: FriendRequest[]
  cards: Record<string, PersonCard | null>
  onMessage: (text: string, error?: boolean) => void
}

/** Requests to answer, then the ones I'm waiting on. Nothing to show → nothing drawn. */
export default function Requests({ incoming, outgoing, cards, onMessage }: RequestsProps) {
  const { t } = useTranslation('friends')
  const actions = useFriendActions()
  const [busy, setBusy] = useState<string | null>(null)

  async function act(key: string, action: () => Promise<void>, done?: string) {
    setBusy(key)
    try {
      await action()
      if (done) onMessage(done)
    } catch (error) {
      onMessage(friendErrorMessage(error), true)
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      {incoming.length > 0 && (
        <section aria-labelledby="requests-in">
          <SectionHeader id="requests-in" title={t('requests.incoming')} />
          <ul className={styles.list}>
            {incoming.map((request) => {
              const name = cards[request.fromUid]?.name || request.fromName
              return (
                <li key={request.id} className={styles.row}>
                  <FriendAvatar card={cards[request.fromUid] ?? null} fallbackName={name} />
                  <span className={styles.who}>
                    <strong className={styles.name}>{name}</strong>
                    <span className={styles.status}>
                      {request.fromEmail || t('requests.fromUsers')}
                    </span>
                  </span>
                  <span className={styles.rowActions}>
                    <Button
                      size="sm"
                      variant="primary"
                      icon="check"
                      loading={busy === `yes:${request.id}`}
                      disabled={busy !== null}
                      aria-label={t('requests.acceptFrom', { name })}
                      onClick={() =>
                        void act(
                          `yes:${request.id}`,
                          () => actions.accept(request),
                          t('accepted', { name }),
                        )
                      }
                    >
                      {t('requests.accept')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={busy === `no:${request.id}`}
                      disabled={busy !== null}
                      aria-label={t('requests.declineFrom', { name })}
                      onClick={() =>
                        void act(`no:${request.id}`, () => actions.deleteRequest(request))
                      }
                    >
                      {t('requests.decline')}
                    </Button>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {outgoing.length > 0 && (
        <section aria-labelledby="requests-out">
          <SectionHeader id="requests-out" title={t('requests.outgoing')} />
          <ul className={styles.list}>
            {outgoing.map((request) => {
              const name = request.toName || request.toEmail
              return (
                <li key={request.id} className={styles.row}>
                  <FriendAvatar card={null} fallbackName={name} />
                  <span className={styles.who}>
                    <strong className={styles.name}>{name}</strong>
                    <span className={styles.status}>
                      {t('requests.sentAt', { time: relativeTime(request.createdAt) })}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === request.id}
                    disabled={busy !== null}
                    aria-label={t('requests.cancelTo', { email: name })}
                    onClick={() => void act(request.id, () => actions.deleteRequest(request))}
                  >
                    {t('requests.cancel')}
                  </Button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
