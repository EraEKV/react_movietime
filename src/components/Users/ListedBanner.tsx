import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { setListed } from '../../hooks/useDirectory'
import Button from '../../shared/ui/Button/Button'
import Dialog from '../../shared/ui/Dialog/Dialog'
import { friendErrorMessage } from '../../utils/friends'
import people from '../People/People.module.css'
import friends from '../Friends/Friends.module.css'

interface ListedBannerProps {
  uid: string
  listed: boolean
  onMessage: (text: string, error?: boolean) => void
}

/** Nobody is on the Users page until they say so here, knowing what everyone will see. */
export default function ListedBanner({ uid, listed, onMessage }: ListedBannerProps) {
  const { t } = useTranslation('friends')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  async function change(next: boolean) {
    setBusy(true)
    try {
      await setListed(uid, next)
      onMessage(t(next ? 'users.shown' : 'users.hidden'))
    } catch (error) {
      onMessage(friendErrorMessage(error), true)
    } finally {
      setBusy(false)
      setAsking(false)
    }
  }

  const button = listed ? (
    <Button size={'md'} loading={busy} onClick={() => void change(false)}>
      {t('users.hideMe')}
    </Button>
  ) : (
    <Button size={'md'} onClick={() => setAsking(true)}>
      {t('users.showMe')}
    </Button>
  )

  return (
    <>
      <p className={people.listed}>
        <span>{t(listed ? 'people.seenHere' : 'people.hiddenHere')}</span>
        {button}
      </p>
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title={t('users.showTitle')}
        footer={
          <>
            <Button onClick={() => setAsking(false)}>{t('cancel')}</Button>
            <Button variant="primary" loading={busy} onClick={() => void change(true)}>
              {t('users.showMe')}
            </Button>
          </>
        }
      >
        <p>{t('users.showIntro')}</p>
        <ul className={friends.opens}>
          <li>{t('users.showsCard')}</li>
          <li>{t('users.showsLists')}</li>
        </ul>
        <p className={friends.note}>{t('users.showNote')}</p>
      </Dialog>
    </>
  )
}
