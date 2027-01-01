import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useFriendActions, useMe } from '../../hooks/useFriends'
import Button from '../../shared/ui/Button/Button'
import Dialog from '../../shared/ui/Dialog/Dialog'
import TextField from '../../shared/ui/TextField/TextField'
import type { FriendRequest } from '../../types/friends'
import { friendErrorMessage, validateFriendEmail } from '../../utils/friends'
import { normalizeEmail } from '../../utils/sharing'
import InviteByLink from './InviteByLink'
import styles from './Friends.module.css'

interface AddFriendDialogProps {
  open: boolean
  onClose: () => void
  incoming: FriendRequest[]
  outgoing: FriendRequest[]
  /** Called with a sentence for the toast; the dialog is closed already. */
  onDone: (message: string) => void
}

/** Two ways to add a friend: a link for any messenger, or a request to their email. */
export default function AddFriendDialog(props: AddFriendDialogProps) {
  const { t } = useTranslation('friends')
  return (
    <Dialog open={props.open} onClose={props.onClose} title={t('add.title')}>
      <AddFriend {...props} />
    </Dialog>
  )
}

function AddFriend({ onClose, incoming, outgoing, onDone }: AddFriendDialogProps) {
  const { t } = useTranslation('friends')
  const me = useMe()
  const actions = useFriendActions()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const problem = validateFriendEmail(email, me?.email ?? null, outgoing)
    if (problem) return setError(problem)
    setBusy(true)
    setError(null)
    try {
      // They asked first: answering is better than a second request the other way.
      const theirs = incoming.find((r) => r.fromEmail === normalizeEmail(email))
      if (theirs) await actions.accept(theirs, outgoing)
      else await actions.send(email)
      onClose()
      onDone(
        theirs
          ? t('accepted', { name: theirs.fromName })
          : t('add.sent', { email: normalizeEmail(email) }),
      )
    } catch (e) {
      setError(friendErrorMessage(e))
      setBusy(false)
    }
  }

  return (
    <div className={styles.dialogBody}>
      <InviteByLink />
      <form className={styles.block} onSubmit={(event) => void handleSubmit(event)} noValidate>
        <h3 className={styles.blockTitle}>{t('add.byEmail')}</h3>
        <div className={styles.inline}>
          <TextField
            label={t('add.email')}
            hideLabel
            type="email"
            icon="mail"
            value={email}
            onChange={(value) => {
              setEmail(value)
              setError(null)
            }}
            placeholder="friend@example.com"
            hint={t('add.hint')}
            error={error}
            autoComplete="off"
          />
          <Button type="submit" variant="primary" loading={busy}>
            {t('add.send')}
          </Button>
        </div>
      </form>
    </div>
  )
}
