import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFriends } from '../../hooks/useFriends'
import { useRequest } from '../../shared/hooks/useRequest'
import Avatar from '../../shared/ui/Avatar/Avatar'
import Icon from '../../shared/ui/Icon/Icon'
import RatingBadge from '../../shared/ui/RatingBadge/RatingBadge'
import Section from '../../shared/ui/Section/Section'
import type { LibraryEntry } from '../../types/library'
import type { MediaKey } from '../../types/media'
import { statusLabel } from '../../utils/library'
import styles from './TitlePage.module.css'

/** What close friends think of this title, those who recommend it first. Hidden without any. */
export default function TitleFriends({ titleKey, id }: { titleKey: MediaKey; id: string }) {
  const { t } = useTranslation('catalog')
  const { friends } = useFriends()
  const close = (friends ?? []).filter((friend) => friend.closeness === 'close')
  const uids = close.map((friend) => friend.uid).toSorted()
  const entries = useRequest<Map<string, LibraryEntry>>(
    uids.length > 0 ? `friends-of:${titleKey}:${uids.join(',')}` : null,
    async () => (await import('../../services/libraryService')).loadEntriesOf(uids, titleKey),
  )
  const people = close
    .flatMap((friend) => {
      const entry = entries.data?.get(friend.uid)
      return entry && friend.card ? [{ uid: friend.uid, card: friend.card, entry }] : []
    })
    .toSorted((a, b) => Number(!a.entry.recommendedAt) - Number(!b.entry.recommendedAt))
  if (people.length === 0) return null

  return (
    <div id={id} className={styles.part}>
      <Section title={t('page.friends')}>
        <ul className={styles.friends}>
          {people.map(({ uid, card, entry }) => (
            <li key={uid}>
              <Avatar name={card.name} photoUrl={card.photoURL} avatar={card.avatar} size={40} />
              <span className={styles.friend}>
                <Link to={`/friends/${uid}`}>{card.name}</Link>
                {entry.recommendedAt && (
                  <span className={styles.recommended}>
                    <Icon name="heart" size={16} />
                    {t('page.recommends')}
                  </span>
                )}
                <span>
                  {statusLabel(entry.status)}
                  {entry.status !== 'completed' &&
                    entry.progress &&
                    `: ${t('page.place', {
                      season: entry.progress.season,
                      episode: entry.progress.episode,
                    })}`}
                </span>
              </span>
              {entry.score !== null && <RatingBadge value={entry.score} />}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
