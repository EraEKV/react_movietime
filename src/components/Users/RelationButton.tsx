import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriendActions } from '../../hooks/useFriends'
import { useNewDesign } from '../../shared/hooks/useNewDesign'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import type { FriendRequest, Friendship } from '../../types/friends'
import { friendErrorMessage, relationOf } from '../../utils/friends'

/** What I already have with people; null until it's known, so no wrong button flashes. */
export interface Known {
  friendships: Friendship[]
  incoming: FriendRequest[]
  outgoing: FriendRequest[]
}

interface RelationButtonProps {
  person: { uid: string; name: string }
  known: Known | null
  size?: 'sm' | 'md'
  onMessage: (text: string, error?: boolean) => void
}

/** Add, cancel, accept or open: the one thing to do next with this person. */
export default function RelationButton({
  person,
  known,
  size = 'md',
  onMessage,
}: RelationButtonProps) {
  const { t } = useTranslation('friends')
  const newDesign = useNewDesign()
  const actions = useFriendActions()
  const [busy, setBusy] = useState(false)
  const { uid, name } = person

  if (!known)
    return (
      <Button size={size} disabled>
        {t('users.add')}
      </Button>
    )
  const relation = relationOf(uid, known)

  if (relation === 'friend') {
    return (
      <ButtonLink
        to={`/friends/${uid}`}
        size={size}
        icon="check"
        aria-label={t('users.openFriend', { name })}
      >
        {t('users.friend')}
      </ButtonLink>
    )
  }

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true)
    try {
      await action()
      onMessage(done)
    } catch (error) {
      onMessage(friendErrorMessage(error), true)
    } finally {
      setBusy(false)
    }
  }

  const request =
    relation === 'incoming'
      ? known.incoming.find((r) => r.fromUid === uid)
      : known.outgoing.find((r) => r.toUid === uid)

  if (request && relation === 'outgoing') {
    return (
      <Button
        size={size}
        variant="ghost"
        loading={busy}
        aria-label={t('requests.cancelTo', { email: name })}
        onClick={() => void run(() => actions.deleteRequest(request), t('users.cancelled'))}
      >
        {t('users.cancelRequest')}
      </Button>
    )
  }
  if (request) {
    return (
      <Button
        size={size}
        variant="primary"
        loading={busy}
        aria-label={t('requests.acceptFrom', { name })}
        onClick={() => void run(() => actions.accept(request), t('accepted', { name }))}
      >
        {t('requests.accept')}
      </Button>
    )
  }
  return (
    <Button
      size={size}
      variant={newDesign ? 'secondary' : 'primary'}
      icon="plus"
      loading={busy}
      aria-label={t('users.addName', { name })}
      onClick={() => void run(() => actions.sendToUser(person), t('add.sent', { email: name }))}
    >
      {t(newDesign ? 'people.befriend' : 'users.add')}
    </Button>
  )
}
