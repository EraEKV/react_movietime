import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Cover from '../components/Cover/Cover'
import Deck from '../components/Deck/Deck'
import PosterCard from '../components/PosterCard/PosterCard'
import PosterRow from '../components/PosterRow/PosterRow'
import StatusMarker from '../components/StatusMarker/StatusMarker'
import Ticket, { NewTicket, TicketSkeleton } from '../components/Ticket/Ticket'
import SystemTicket from '../components/Layout/SystemTicket'
import Progress from '../components/TitlePage/Progress'
import { useTheme } from '../hooks/useTheme'
import { imageUrl } from '../shared/api/tmdb'
import { useNewDesign } from '../shared/hooks/useNewDesign'
import { setNewDesign } from '../shared/lib/design'
import type { Language } from '../shared/types/preferences'
import ActionButton from '../shared/ui/ActionButton/ActionButton'
import Button from '../shared/ui/Button/Button'
import type { ButtonSize, ButtonVariant } from '../shared/ui/Button/variants'
import ButtonLink from '../shared/ui/ButtonLink/ButtonLink'
import Chip from '../shared/ui/Chip/Chip'
import FilterChip from '../shared/ui/Chip/FilterChip'
import IconButton from '../shared/ui/IconButton/IconButton'
import RatingBadge from '../shared/ui/RatingBadge/RatingBadge'
import SegmentedControl from '../shared/ui/SegmentedControl/SegmentedControl'
import PosterSkeleton from '../shared/ui/Skeleton/PosterSkeleton'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { languageChanged, selectLanguage } from '../store/preferencesSlice'
import { toDeckTitle } from '../utils/deck'
import styles from './UiPage.module.css'

// Development only, so the samples live here and not in the dictionaries.
const TEXT = {
  en: {
    plan: 'New plan',
    share: 'Share',
    all: 'All tickets',
    remove: 'Delete list',
    long: 'Send the ticket and open the room for everyone',
    understood: 'Beautiful shots',
    refine: ['Shorter', 'Simpler plot', 'Without watched'],
    kinds: ['All', 'Movies', 'Series'],
    views: ['Grid', 'Rows'],
    players: ['Player 1', 'Player 2', 'Player 3'],
    best: 'Best',
    film: 'Interstellar',
    show: 'Breaking Bad',
    longTitle: 'Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb',
  },
  ru: {
    plan: 'Новый план',
    share: 'Поделиться',
    all: 'Все билеты',
    remove: 'Удалить полку',
    long: 'Отправить билет и открыть комнату для всех',
    understood: 'Красивые кадры',
    refine: ['Короче', 'Проще сюжет', 'Без просмотренных'],
    kinds: ['Всё', 'Фильмы', 'Сериалы'],
    views: ['Сетка', 'Список'],
    players: ['Плеер 1', 'Плеер 2', 'Плеер 3'],
    best: 'Лучший',
    film: 'Интерстеллар',
    show: 'Во все тяжкие',
    longTitle: 'Доктор Стрейнджлав, или Как я научился не волноваться и полюбил атомную бомбу',
  },
  kk: {
    plan: 'Жаңа жоспар',
    share: 'Бөлісу',
    all: 'Барлық билеттер',
    remove: 'Тізімді жою',
    long: 'Билетті жіберіп, бөлмені барлығына ашу',
    understood: 'Әдемі кадрлар',
    refine: ['Қысқарақ', 'Сюжеті жеңілірек', 'Көрілгендерсіз'],
    kinds: ['Барлығы', 'Фильмдер', 'Сериалдар'],
    views: ['Тор', 'Тізім'],
    players: ['Ойнатқыш 1', 'Ойнатқыш 2', 'Ойнатқыш 3'],
    best: 'Ең жақсы',
    film: 'Жұлдызаралық',
    show: 'Ауыр жол',
    longTitle: 'Доктор Стрейнджлав немесе Мен қалай уайымдауды қойып, бомбаны жақсы көріп кеттім',
  },
}

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'danger', 'danger-solid']
const SIZES: ButtonSize[] = ['sm', 'md', 'lg']
const SCORES = [9.5, 8.1, 7.2, 6.4, 3.8, null]
const FILM_PATH = '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg'
const SHOW_PATH = '/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg'
const FILM = imageUrl(FILM_PATH, 'w342')
const SHOW = imageUrl(SHOW_PATH, 'w342')
const noop = () => {}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.block}>
      <h2 className={styles.title}>{title}</h2>
      {children}
    </section>
  )
}

/** Every base component in every state, with switches for design, theme and language. */
export default function UiPage() {
  const { t } = useTranslation('home')
  const dispatch = useAppDispatch()
  const language = useAppSelector(selectLanguage)
  const { theme, setTheme } = useTheme()
  const newDesign = useNewDesign()
  const [kind, setKind] = useState('0')
  const [view, setView] = useState('0')
  const [player, setPlayer] = useState('0')
  const [picked, setPicked] = useState(0)
  const [front, setFront] = useState(0)
  const text = TEXT[language]
  const deck = [text.film, text.show, text.longTitle, text.film, text.show].map((title, i) =>
    toDeckTitle({
      mediaType: i % 2 ? 'tv' : 'movie',
      id: i + 1,
      title,
      posterPath: [FILM_PATH, SHOW_PATH, null][i % 3] ?? null,
      date: '2014-11-05',
      rating: SCORES[i] ?? 0,
      genreIds: [],
    }),
  )
  const options = (labels: string[]) => labels.map((label, i) => ({ value: String(i), label }))

  return (
    <main className={styles.page}>
      <header className={styles.switches}>
        <SegmentedControl
          label="Design"
          value={newDesign ? '2' : '1'}
          onChange={(value) => setNewDesign(value === '2')}
          options={[
            { value: '1', label: 'Movietime' },
            { value: '2', label: 'Movietime 2' },
          ]}
        />
        <SegmentedControl
          label="Theme"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'dark', label: 'Dark', icon: 'moon' },
            { value: 'light', label: 'Light', icon: 'sun' },
          ]}
        />
        <SegmentedControl<Language>
          label="Language"
          value={language}
          onChange={(value) => dispatch(languageChanged(value))}
          options={[
            { value: 'en', label: 'EN' },
            { value: 'ru', label: 'RU' },
            { value: 'kk', label: 'KK' },
          ]}
        />
      </header>

      <h1 className={styles.heading}>UI</h1>

      <Block title="Button">
        {VARIANTS.map((variant) => (
          <div key={variant} className={styles.row}>
            {SIZES.map((size) => (
              <Button key={size} variant={variant} size={size} icon="plus">
                {text.plan}
              </Button>
            ))}
            <Button variant={variant} loading>
              {text.plan}
            </Button>
            <Button variant={variant} disabled>
              {text.plan}
            </Button>
            <code className={styles.note}>{variant}</code>
          </div>
        ))}
        <div className={styles.row}>
          <IconButton icon="share" label={text.share} />
          <IconButton icon="share" label={text.share} variant="secondary" />
          <IconButton icon="heart" label={text.share} pressed />
          <IconButton icon="more" label={text.share} size="sm" />
          <ButtonLink to="/ui" iconOnly icon="calendar" aria-label={text.plan} variant="primary" />
          <ButtonLink to="/ui" icon="calendar">
            {text.all}
          </ButtonLink>
        </div>
        <div className={styles.narrow}>
          <Button variant="primary" block icon="send">
            {text.long}
          </Button>
          <Button variant="danger" block icon="trash">
            {text.remove}
          </Button>
        </div>
      </Block>

      <Block title="Chip">
        <div className={styles.row}>
          <FilterChip label={text.understood} onRemove={noop} />
          {text.refine.map((label, i) => (
            <Chip key={label} selected={picked === i} onClick={() => setPicked(i)}>
              {label}
            </Chip>
          ))}
        </div>
        <div className={styles.row}>
          <Chip>{text.refine[0]}</Chip>
          <Chip icon="clock">2:49</Chip>
          <Chip to="/ui">{text.all}</Chip>
          <Chip to="/ui" tone="tonight" icon="calendar">
            21:00
          </Chip>
        </div>
        <div className={styles.picture} style={{ backgroundImage: `url(${FILM})` }}>
          <Chip tone="onImage">{text.understood}</Chip>
          <Chip tone="onImage" to="/ui">
            {text.refine[0]}
          </Chip>
        </div>
      </Block>

      <Block title="Segmented">
        <div className={styles.row}>
          <SegmentedControl
            label="Kind"
            value={kind}
            onChange={setKind}
            options={options(text.kinds)}
          />
          <SegmentedControl
            label="View"
            value={view}
            onChange={setView}
            options={options(text.views).map((option, i) => ({
              ...option,
              icon: i === 0 ? ('grid' as const) : ('rows' as const),
              hideLabel: true,
            }))}
          />
        </div>
        <SegmentedControl
          label="Player"
          value={player}
          onChange={setPlayer}
          stacked
          options={options(text.players).map((option, i) => ({
            ...option,
            note: i === 0 ? text.best : undefined,
          }))}
        />
      </Block>

      <Block title="RatingBadge">
        {(['sm', 'lg'] as const).map((size) => (
          <div key={size} className={styles.row}>
            {SCORES.map((score) => (
              <RatingBadge key={score} value={score} size={size} />
            ))}
          </div>
        ))}
      </Block>

      <Block title="PosterCard">
        <PosterRow label="PosterCard">
          <li>
            <PosterCard title={text.film} href="/ui" posterUrl={FILM} year="2014" rating={8.5} />
          </li>
          <li>
            <PosterCard
              title={text.show}
              href="/ui"
              posterUrl={SHOW}
              year="2008"
              meta="2×04"
              rating={8.9}
              badge={<StatusMarker status="watching" onPoster />}
              progress={0.4}
              placeholderIcon="tv"
            />
          </li>
          <li>
            <PosterCard
              title={text.longTitle}
              href="/ui"
              posterUrl={null}
              year="1964"
              rating={8.1}
              actions={<IconButton icon="plus" label={text.plan} variant="secondary" size="sm" />}
            />
          </li>
          <li>
            <PosterCard title={text.film} href="/ui" posterUrl={null} rating={null} />
          </li>
          <li>
            <PosterSkeleton />
          </li>
        </PosterRow>
      </Block>

      {/* Only the new design has these. */}
      {newDesign && (
        <>
          <Block title="ActionButton">
            <div className={styles.row}>
              <ActionButton icon="x" title={t('tonight.skip')} note={t('tonight.skipNote')} />
              <ActionButton
                tone="main"
                icon="play"
                title={t('tonight.watch')}
                note={t('tonight.watchNote')}
                to="/ui"
              />
              <ActionButton
                tone="save"
                icon="bookmark"
                title={t('tonight.save')}
                note={t('tonight.saveNote')}
              />
              <ActionButton
                icon="x"
                title={t('tonight.skip')}
                note={t('tonight.skipNote')}
                disabled
              />
            </div>
          </Block>
          <Block title="Ticket">
            <div className={styles.tickets}>
              <Ticket
                to="/ui"
                title={text.film}
                posterUrl={FILM}
                day="03.01"
                time="21:00"
                kind={t('tonight.tickets.film')}
                number="M·04"
                people={['Dana', 'Aidar']}
                company="Dana, Aidar"
              />
              <Ticket
                to="/ui"
                title={text.longTitle}
                posterUrl={null}
                day="09.01"
                time="19:00"
                kind={t('tonight.tickets.episode')}
                number="2×04"
                people={[]}
                company={t('tonight.tickets.alone')}
              />
              <TicketSkeleton />
              <NewTicket to="/ui" />
            </div>
          </Block>
          <Block title="Cover">
            <Cover backdropPath="/xJHokMbljvjADYdit5fK5VQsXEG.jpg">
              <h2>{text.longTitle}</h2>
              <div className={styles.row}>
                <Chip tone="onImage">{text.kinds[1]}</Chip>
                <Button>{text.share}</Button>
              </div>
            </Cover>
          </Block>
          <Block title="Progress">
            <Progress
              title={text.show}
              minute={23}
              runtime={47}
              done={10}
              total={62}
              onWatch={noop}
            />
          </Block>
          <Block title="StateTicket">
            {(['notFound', 'offline', 'error', 'update'] as const).map((kind) => (
              <SystemTicket
                key={kind}
                kind={kind}
                title={text.film}
                text={text.long}
                actions={<Button>{text.plan}</Button>}
              />
            ))}
          </Block>
          <Block title="Deck">
            <Deck
              titles={deck}
              front={front}
              onFront={setFront}
              onSkip={noop}
              onSave={noop}
              gone={null}
            />
          </Block>
        </>
      )}
    </main>
  )
}
