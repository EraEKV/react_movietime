import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriendActions } from '../../hooks/useFriends'
import Button from '../../shared/ui/Button/Button'
import Card from '../../shared/ui/Card/Card'
import Dialog from '../../shared/ui/Dialog/Dialog'
import Icon from '../../shared/ui/Icon/Icon'
import type { Friendship } from '../../types/friends'
import { friendErrorMessage } from '../../utils/friends'
import styles from './Friends.module.css'

interface CloseFriendCardProps {
  friend: Friendship
  name: string
  onMessage: (text: string, error?: boolean) => void
}

/**
 * Close friends see everything of each other, so both must want it. Saying yes always goes
 * through a dialog that lists what will be open; stopping works at once and for both.
 */
export default function CloseFriendCard({ friend, name, onMessage }: CloseFriendCardProps) {
  const { t } = useTranslation('friends')
  const actions = useFriendActions()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState<'ask' | 'end' | null>(null)
  const { closeness } = friend

  async function run(kind: 'ask' | 'end', action: () => Promise<void>, done: string) {
    setBusy(kind)
    try {
      await action()
      setConfirming(false)
      onMessage(done)
    } catch (error) {
      setConfirming(false)
      onMessage(friendErrorMessage(error), true)
    } finally {
      setBusy(null)
    }
  }

  const end = (label: string, done: string) => (
    <Button
      variant={closeness === 'invited' ? 'ghost' : 'secondary'}
      loading={busy === 'end'}
      disabled={busy !== null}
      onClick={() => void run('end', () => actions.endClose(friend), done)}
    >
      {label}
    </Button>
  )

  return (
    <Card as="section" className={styles.close} aria-labelledby="close-title">
      <span className={styles.closeIcon} aria-hidden="true">
        <Icon name="heart" size={20} />
      </span>
      <div className={styles.closeText}>
        <h2 id="close-title" className={styles.blockTitle}>
          {t(`close.${closeness}.title`, { name })}
        </h2>
        <p className={styles.note}>{t(`close.${closeness}.text`, { name })}</p>
      </div>
      <div className={styles.rowActions}>
        {(closeness === 'none' || closeness === 'invited') && (
          <Button
            variant={closeness === 'invited' ? 'primary' : 'secondary'}
            disabled={busy !== null}
            onClick={() => setConfirming(true)}
          >
            {t(closeness === 'invited' ? 'close.agree' : 'close.ask')}
          </Button>
        )}
        {closeness === 'invited' && end(t('requests.decline'), t('close.declined'))}
        {closeness === 'asked' && end(t('close.takeBack'), t('close.takenBack'))}
        {closeness === 'close' && end(t('close.stop'), t('close.stopped', { name }))}
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t('close.confirmTitle', { name })}
        footer={
          <>
            <Button onClick={() => setConfirming(false)}>{t('cancel')}</Button>
            <Button
              variant="primary"
              loading={busy === 'ask'}
              onClick={() =>
                void run(
                  'ask',
                  () => actions.askClose(friend),
                  t(closeness === 'invited' ? 'close.nowClose' : 'close.asked.toast', { name }),
                )
              }
            >
              {t(closeness === 'invited' ? 'close.agree' : 'close.ask')}
            </Button>
          </>
        }
      >
        <p>{t('close.confirmIntro', { name })}</p>
        <ul className={styles.opens}>
          <li>{t('close.opensLibrary')}</li>
          <li>{t('close.opensLists')}</li>
          <li>{t('close.opensPlans')}</li>
        </ul>
        <p className={styles.note}>{t('close.confirmNote')}</p>
      </Dialog>
    </Card>
  )
}
