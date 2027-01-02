import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import CloseFriendCard from '../components/Friends/CloseFriendCard'
import FriendAvatar from '../components/Friends/FriendAvatar'
import FriendLibrary from '../components/Friends/FriendLibrary'
import FriendLists from '../components/Friends/FriendLists'
import FriendPlanner from '../components/Friends/FriendPlanner'
import { CloseLibrary, FriendShelves } from '../components/NewPeople/FriendSections'
import people from '../components/NewPeople/NewPeople.module.css'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import { useFriendActions, useFriends, useMe, useNow } from '../hooks/useFriends'
import { useTimedState } from '../shared/hooks/useTimedState'
import BackButton from '../shared/ui/BackButton/BackButton'
import { buttonClass } from '../shared/ui/Button/variants'
import Button from '../shared/ui/Button/Button'
import Dialog from '../shared/ui/Dialog/Dialog'
import ErrorState from '../shared/ui/EmptyState/ErrorState'
import Icon from '../shared/ui/Icon/Icon'
import Menu from '../shared/ui/Menu/Menu'
import Skeleton from '../shared/ui/Skeleton/Skeleton'
import Tabs from '../shared/ui/Tabs/Tabs'
import Toast from '../shared/ui/Toast/Toast'
import type { Friend } from '../types/friends'
import { friendErrorMessage, isOnline, presenceLabel } from '../utils/friends'
import styles from './FriendsPage.module.css'
import NotFoundPage from './NotFoundPage'

const TABS = ['lists', 'planner', 'library'] as const
type Tab = (typeof TABS)[number]

/** /friends/:uid: who they are, how close you are, and what they let you see. */
export default function FriendPage() {
  const { t } = useTranslation('friends')
  const { uid = '' } = useParams()
  const me = useMe()
  const { status, friends, retry } = useFriends()
  const friend = friends?.find((f) => f.uid === uid)

  if (me && status === 'error') return <ErrorState title={t('loadError')} onRetry={retry} />
  if (me && !friends) return <Skeleton height={320} radius="md" />
  if (!friend) return <NotFoundPage title={t('page.missingTitle')} text={t('page.missingBody')} />
  return <FriendView key={uid} friend={friend} />
}

function FriendView({ friend }: { friend: Friend }) {
  const { t } = useTranslation(['friends', 'common'])
  const navigate = useNavigate()
  const newDesign = useNewDesign()
  const actions = useFriendActions()
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const [removing, setRemoving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, showToast] = useTimedState<{ text: string; error?: boolean }>(5000)
  const tab: Tab = TABS.find((value) => value === params.get('tab')) ?? 'lists'

  const name = friend.card?.name || t('someone')
  const online = isOnline(friend.presence)
  const view = { uid: friend.uid, name, close: friend.closeness === 'close' }

  async function handleRemove() {
    setBusy(true)
    try {
      await actions.remove(friend)
      navigate('/friends', { replace: true, state: { notice: t('remove.done', { name }) } })
    } catch (error) {
      setBusy(false)
      setRemoving(false)
      showToast({ text: friendErrorMessage(error), error: true })
    }
  }

  return (
    <article className={styles.wide} aria-labelledby="friend-name">
      <title>{t('common:ui.pageTitle', { title: name })}</title>
      <BackButton />
      <header className={styles.person}>
        <FriendAvatar
          card={friend.card}
          fallbackName={name}
          online={online}
          size={newDesign ? 112 : 72}
        />
        <div className={styles.identity}>
          <h1 id="friend-name" className={styles.name}>
            {name}
          </h1>
          <p className={online ? styles.online : styles.presence}>
            {[
              newDesign
                ? presenceLabel(friend.presence, now).trim()
                : presenceLabel(friend.presence, now),
              ...(newDesign && view.close ? [t('people.close'), t('people.wholeLibrary')] : []),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {newDesign && (
          <ButtonLink to={`/planner/new?with=${friend.uid}`} variant="primary" size="lg">
            {t('people.askWatch')}
          </ButtonLink>
        )}
        <Menu
          label={t('page.more', { name })}
          align="right"
          triggerClassName={buttonClass('ghost', 'md', { iconOnly: true })}
          trigger={<Icon name="more" size={20} />}
          items={[
            {
              label: t('remove.action'),
              icon: 'trash',
              danger: true,
              onSelect: () => setRemoving(true),
            },
          ]}
        />
      </header>

      <CloseFriendCard
        friend={friend}
        name={name}
        onMessage={(text, error) => showToast({ text, error })}
      />

      {newDesign && !params.has('tab') ? (
        <div className={people.page}>
          {view.close && <CloseLibrary uid={view.uid} />}
          <FriendShelves uid={view.uid} reach={view.close ? 'close' : 'friend'} />
          <ButtonLink to={`/friends/${view.uid}?tab=planner`} icon="calendar">
            {t('people.plans')}
          </ButtonLink>
        </div>
      ) : (
        <>
          <Tabs
            label={t('page.tabs', { name })}
            value={tab}
            panelId="friend-panel"
            onChange={(next) =>
              setParams(next === 'lists' && !newDesign ? {} : { tab: next }, { replace: true })
            }
            items={[
              { value: 'lists', label: t('page.lists'), icon: 'list' },
              { value: 'planner', label: t('page.planner'), icon: 'calendar' },
              { value: 'library', label: t('page.library'), icon: 'bookmark' },
            ]}
          />
          <div id="friend-panel" role="tabpanel" aria-label={t(`page.${tab}`)}>
            {tab === 'lists' && (
              <FriendLists uid={view.uid} name={name} reach={view.close ? 'close' : 'friend'} />
            )}
            {tab === 'planner' && <FriendPlanner {...view} />}
            {tab === 'library' && <FriendLibrary {...view} />}
          </div>
        </>
      )}

      <Dialog
        open={removing}
        onClose={() => setRemoving(false)}
        title={t('remove.title', { name })}
        footer={
          <>
            <Button onClick={() => setRemoving(false)}>{t('cancel')}</Button>
            <Button variant="danger" loading={busy} onClick={() => void handleRemove()}>
              {t('remove.action')}
            </Button>
          </>
        }
      >
        <p>{t('remove.body', { name })}</p>
      </Dialog>
      {toast && <Toast icon={toast.error ? 'alert' : 'check'}>{toast.text}</Toast>}
    </article>
  )
}
