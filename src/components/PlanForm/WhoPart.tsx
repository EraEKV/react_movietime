import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../hooks/useAuth'
import Button from '../../shared/ui/Button/Button'
import FilterChip from '../../shared/ui/Chip/FilterChip'
import TextField from '../../shared/ui/TextField/TextField'
import type { Invitee } from '../../types/sharing'
import { normalizeEmail, validateInvite } from '../../utils/sharing'
import FriendChoice from '../Friends/FriendChoice'
import styles from './PlanForm.module.css'

interface WhoPartProps {
  people: Invitee[]
  onChange: (people: Invitee[]) => void
}

/** Part 3: who comes along. Friends by one press, anybody else by email; nobody is fine too. */
export default function WhoPart({ people, onChange }: WhoPartProps) {
  const { t } = useTranslation('planner')
  const { user } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const emails = people.flatMap((person) => ('email' in person ? [person.email] : []))
  const friends = people.flatMap((person) => ('uid' in person ? [person.uid] : []))

  function add(event: FormEvent) {
    event.preventDefault()
    const roles = Object.fromEntries(emails.map((known) => [known, 'editor' as const]))
    const problem = validateInvite(email, { ownEmail: user?.email ?? null, roles })
    if (problem) return setError(problem)
    onChange([...people, { email: normalizeEmail(email) }])
    setEmail('')
    setError(null)
  }

  return (
    <div className={styles.stack}>
      <FriendChoice
        taken={[]}
        chosen={friends}
        onPick={(friend) =>
          onChange(
            friends.includes(friend.uid)
              ? people.filter((person) => !('uid' in person && person.uid === friend.uid))
              : [...people, friend],
          )
        }
      />
      <form className={styles.email} onSubmit={add} noValidate>
        <TextField
          label={t('one.email')}
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder={t('one.emailPlaceholder')}
          value={email}
          onChange={(value) => {
            setEmail(value)
            setError(null)
          }}
          error={error}
        />
        <Button type="submit" icon="plus">
          {t('one.addEmail')}
        </Button>
      </form>
      {emails.length > 0 && (
        <ul className={styles.choices} aria-label={t('one.invited')}>
          {emails.map((known) => (
            <li key={known}>
              <FilterChip
                label={known}
                onRemove={() =>
                  onChange(
                    people.filter((person) => !('email' in person && person.email === known)),
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
      <p className={styles.muted}>{t('one.whoNote')}</p>
    </div>
  )
}
