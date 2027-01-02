import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLibrary } from '../../hooks/useLibrary'
import { useMyLists, useSharedLists } from '../../hooks/useLists'
import type { usePlanDraft } from '../../hooks/usePlanDraft'
import type { PickerKind, SourcePick } from '../../hooks/usePlanSource'
import { useTitleSearch } from '../../hooks/useTitleSearch'
import { imageUrl } from '../../shared/api/tmdb'
import { useImageFailed } from '../../shared/hooks/useImageFailed'
import { getYear } from '../../shared/lib/format'
import Banner from '../../shared/ui/Banner/Banner'
import Button from '../../shared/ui/Button/Button'
import ButtonLink from '../../shared/ui/ButtonLink/ButtonLink'
import ErrorState from '../../shared/ui/EmptyState/ErrorState'
import Icon from '../../shared/ui/Icon/Icon'
import SegmentedControl from '../../shared/ui/SegmentedControl/SegmentedControl'
import Skeleton from '../../shared/ui/Skeleton/Skeleton'
import TextField from '../../shared/ui/TextField/TextField'
import StartStep from '../Planner/StartStep'
import styles from './NewPlan.module.css'

type Draft = ReturnType<typeof usePlanDraft>

const SHOWN = 8

/** Part 1: what is watched. The chosen title is a row; "Another" opens the search again. */
export default function WhatPart({ draft }: { draft: Draft }) {
  const { t } = useTranslation(['planner', 'common'])
  const { pick, loaded, source, kind } = draft
  const [searching, setSearching] = useState(pick === null)
  const [starting, setStarting] = useState(false)

  function choose(next: SourcePick) {
    draft.changePick(next)
    setSearching(false)
    setStarting(false)
  }

  const first = draft.units[0]
  let fact = ''
  if (!loaded) fact = t('new.loadingEpisodes')
  else if (draft.isMovie) fact = t('common:title.movie')
  else if (first?.season != null && first.episode != null) {
    fact = t('one.startsWith', { season: first.season, episode: first.episode })
  } else if (draft.isList) fact = t('common:count.movies', { count: draft.units.length })

  return (
    <div className={styles.stack}>
      <SegmentedControl<PickerKind>
        label={t('one.what')}
        value={kind}
        onChange={(next) => {
          draft.setKind(next)
          setSearching(true)
        }}
        options={[
          { value: 'series', label: t('source.series') },
          { value: 'movie', label: t('source.movie') },
          { value: 'list', label: t('one.shelf') },
        ]}
      />
      {pick && !searching ? (
        <>
          <div className={styles.picked}>
            <Cover path={draft.posterPath} />
            <div className={styles.pickedText}>
              <b>{draft.name || t('source.selected')}</b>
              <span aria-live="polite">{fact}</span>
            </div>
            <Button icon="refresh" onClick={() => setSearching(true)}>
              {t('one.another')}
            </Button>
          </div>
          {source.status === 'error' && (
            <ErrorState
              title={t(draft.isList ? 'new.listError' : 'new.episodesError')}
              body={source.error.message}
              onRetry={source.reload}
              headingLevel="h3"
            />
          )}
          {loaded && loaded.units.length === 0 && (
            <Banner tone="warning" icon="alert">
              {t(draft.isList ? 'new.emptyList' : 'new.emptySeries')}
            </Banner>
          )}
          {loaded && loaded.units.length > 1 && !draft.isMovie && (
            <div className={styles.stack}>
              <Button
                variant="ghost"
                size="sm"
                icon={starting ? 'check' : 'skip'}
                className={styles.startToggle}
                aria-expanded={starting}
                onClick={() => setStarting(!starting)}
              >
                {t(starting ? 'one.startDone' : 'one.startOther')}
              </Button>
              {starting && (
                <StartStep
                  kind={draft.isList ? 'list' : 'series'}
                  units={draft.ordered}
                  progress={draft.progress}
                  choice={draft.startChoice}
                  onChange={draft.setChoice}
                  skipped={loaded.skipped}
                />
              )}
            </div>
          )}
        </>
      ) : kind === 'list' ? (
        <ShelfSearch onPick={choose} />
      ) : (
        <TitleSearch key={kind} kind={kind} onPick={choose} />
      )}
    </div>
  )
}

function Cover({ path }: { path: string | null }) {
  const src = imageUrl(path, 'w185')
  const image = useImageFailed(src)
  return (
    <span className={styles.cover} aria-hidden="true">
      {image.failed ? (
        <Icon name="film" size={24} />
      ) : (
        <img src={src ?? ''} alt="" onError={image.onError} />
      )}
    </span>
  )
}

interface Offer {
  pick: SourcePick
  note: string
}

function Offers({ offers, onPick }: { offers: Offer[]; onPick: (pick: SourcePick) => void }) {
  return (
    <ul className={styles.offers}>
      {offers.map(({ pick, note }) => (
        <li key={pick.id}>
          <button type="button" className={styles.offer} onClick={() => onPick(pick)}>
            <Cover path={pick.posterPath} />
            <b>{pick.title}</b>
            <span>{note}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

const OffersSkeleton = ({ label }: { label: string }) => (
  <div className={styles.offers} role="status" aria-label={label}>
    {[0, 1, 2, 3].map((i) => (
      <Skeleton key={i} ratio="2 / 3" radius="poster" />
    ))}
  </div>
)

/** Without a query: what is in the library, started titles first. */
function TitleSearch({
  kind,
  onPick,
}: {
  kind: 'series' | 'movie'
  onPick: (pick: SourcePick) => void
}) {
  const { t } = useTranslation('planner')
  const mediaType = kind === 'movie' ? 'movie' : 'tv'
  const word = kind === 'movie' ? 'Movie' : ''
  const [query, setQuery] = useState('')
  const search = useTitleSearch(query)
  const { entries } = useLibrary()
  const order = { watching: 0, plan: 1, dropped: 2, completed: 3 }
  const saved: Offer[] = entries
    .filter((entry) => entry.mediaType === mediaType)
    .toSorted((a, b) => order[a.status] - order[b.status])
    .slice(0, SHOWN)
    .map((entry) => ({
      pick: { kind, id: entry.tmdbId, title: entry.title, posterPath: entry.posterPath },
      note: entry.year ?? '',
    }))
  const asked = !search.tooShort
  const found: Offer[] =
    search.status === 'success'
      ? search.data
          .filter((item) => item.mediaType === mediaType)
          .slice(0, SHOWN)
          .map((item) => ({
            pick: { kind, id: item.id, title: item.title, posterPath: item.posterPath },
            note: getYear(item.date) ?? '',
          }))
      : []

  return (
    <div className={styles.stack}>
      <TextField
        label={t(`source.search${word}`)}
        hideLabel
        icon="search"
        type="search"
        placeholder={t(`source.placeholder${word}`)}
        value={query}
        onChange={setQuery}
      />
      {asked ? (
        search.status === 'error' ? (
          <ErrorState
            title={t('source.searchError')}
            body={search.error.message}
            onRetry={search.reload}
            headingLevel="h3"
          />
        ) : search.pending || search.status !== 'success' ? (
          <OffersSkeleton label={t('source.searching')} />
        ) : found.length > 0 ? (
          <Offers offers={found} onPick={onPick} />
        ) : (
          <p className={styles.muted}>{t(`source.noMatch${word}`, { query: query.trim() })}</p>
        )
      ) : saved.length > 0 ? (
        <>
          <h3 className={styles.label}>{t('source.fromLibrary')}</h3>
          <Offers offers={saved} onPick={onPick} />
        </>
      ) : (
        <p className={styles.muted}>{t(`source.hint${word}`)}</p>
      )}
    </div>
  )
}

function ShelfSearch({ onPick }: { onPick: (pick: SourcePick) => void }) {
  const { t } = useTranslation(['planner', 'common'])
  const mine = useMyLists()
  const shared = useSharedLists()
  if (mine.status === 'error') {
    return (
      <ErrorState
        title={t('source.listsError')}
        body={mine.error.message}
        onRetry={mine.retry}
        headingLevel="h3"
      />
    )
  }
  if (mine.status !== 'success') return <OffersSkeleton label={t('source.loadingLists')} />
  const lists = [...mine.data, ...(shared.status === 'success' ? shared.data : [])]
  if (lists.length === 0) {
    return (
      <Banner
        action={
          <ButtonLink to="/lists/new" size="sm" icon="plus">
            {t('source.newList')}
          </ButtonLink>
        }
      >
        {t('source.noLists')}
      </Banner>
    )
  }
  return (
    <Offers
      offers={lists.map((list) => ({
        pick: {
          kind: 'list',
          id: list.id,
          title: list.name,
          posterPath: list.covers[0] ?? null,
        },
        note: t('common:count.titles', { count: list.itemCount }),
      }))}
      onPick={onPick}
    />
  )
}
