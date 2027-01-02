import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { setListed } from '../../hooks/useDirectory'
import Banner from '../../shared/ui/Banner/Banner'
import Button from '../../shared/ui/Button/Button'
import Dialog from '../../shared/ui/Dialog/Dialog'
import { friendErrorMessage } from '../../utils/friends'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import people from '../NewPeople/NewPeople.module.css'
import friends from '../Friends/Friends.module.css'

interface ListedBannerProps {
  uid: string
  listed: boolean
  onMessage: (text: string, error?: boolean) => void
}

/** Nobody is on the Users page until they say so here, knowing what everyone will see. */
export default function ListedBanner({ uid, listed, onMessage }: ListedBannerProps) {
  const { t } = useTranslation('friends')
  const newDesign = useNewDesign()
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
    <Button size={newDesign ? 'md' : 'sm'} loading={busy} onClick={() => void change(false)}>
      {t('users.hideMe')}
    </Button>
  ) : (
    <Button size={newDesign ? 'md' : 'sm'} onClick={() => setAsking(true)}>
      {t('users.showMe')}
    </Button>
  )

  return (
    <>
      {newDesign ? (
        <p className={people.listed}>
          <span>{t(listed ? 'people.seenHere' : 'people.hiddenHere')}</span>
          {button}
        </p>
      ) : (
        <Banner icon={listed ? 'eye' : 'eye-off'} action={button}>
          {t(listed ? 'users.listedText' : 'users.unlistedText')}
        </Banner>
      )}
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
