# Architecture

This document has two parts:

1. **[Overview](#overview)**: how the app is organized (the features are in
   [PROJECT_PLAN.md](PROJECT_PLAN.md)).
2. **[Implementation details](#implementation-details)**: how the existing code
   works (catalog, title pages, heatmap, library) and which React patterns it uses.

## Overview

### Folder structure

```
src/
├── shared/         no business meaning; must not import from the rest of src (ESLint rule)
│   ├── ui/         UI kit: Button, Dialog, Menu, Field, Tabs, Toast, Skeleton, Avatar, …
│   ├── hooks/      useFetch, useRequest, useSubscription, useDebouncedValue, useMediaQuery,
│   │               useOnlineStatus, useForm, useTimedState, useTmdbLanguage
│   ├── lib/        cx, format, relativeTime, validation, rovingFocus, redirect, notice, rating
│   ├── api/        tmdb.ts: TMDB client, endpoint builders, ApiError
│   ├── i18n/       i18next setup, languages list, Intl helpers (JSON lives in `public/locales/`)
│   ├── styles/     global.css, design tokens, themes
│   └── types/      Option, RequestStatus, Language, ThemePreference
├── services/       firebase.ts, authService, profileService, libraryService, listsService,
│                   sharingService, plannerService, marathonVotesService, notificationsService,
│                   pushService, mailService, activityService, friendsService
├── storage/        localStorage modules (guest library, preferences)
├── store/          store.ts, hooks.ts (typed useAppDispatch / useAppSelector),
│                   authSlice, librarySlice, preferencesSlice, listeners.ts
├── types/          TMDB responses, Firestore documents, shared types
├── hooks/          hooks with app data: useAuth, useLibrary, useLists, usePlanner,
│                   useSharing, useDashboardStats, useTheme, …
├── components/     app components, one folder per component + CSS Module
│   ├── auth/       ProtectedRoute, GuestRoute, UserMenu, GoogleButton
│   ├── Layout/     Header, TabBar, LanguageMenu, ProfileLayout
│   └── …           Planner, Library, ListCard, PosterCard, Dashboard, …
├── pages/          one file per route
├── sw.ts           service worker (Workbox)
└── utils/          pure domain functions: media, filters, schedule, stats, calendar, sharing
api/                server handlers (Request in, Response out): tmdb, ics, push, push-notify,
                    send-invite, send-role-change, send-welcome; `_lib/` holds the helpers
worker/             the Cloudflare Worker: routes /api/* and /__/*, edge cache for the TMDB proxy
public/             icons, locales, robots.txt, `_headers` (cache lifetimes of static files)
firestore.rules, firestore.indexes.json, wrangler.jsonc
```

Rule of thumb: **pages and components render and handle events; hooks connect React state to
services; services talk to the network or storage; utils are pure and know nothing about
React.**

### Design system and styles

- **Tokens** (`shared/styles/tokens.css`): every colour and shadow has a dark and a light value under
  `[data-theme='dark']` / `[data-theme='light']`; spacing (`--space-1…16`, 4/8 scale), radius,
  layout and z-index tokens are theme-independent. Dark is the default.
- **Theme switch = one attribute.** `<html data-theme>` swaps every colour at once; components
  only ever write `var(--token)`, never a hex value. An inline script in `index.html` applies the
  saved theme before the first paint, so there is no flash of the wrong theme.
- **The new design** is being moved in step by step behind `<html data-design="2">`; without the
  attribute none of it applies. `?design=2` turns it on for this browser, `?design=1` turns it off
  (the script in `index.html`, `shared/lib/design.ts`). It gives the same tokens new values; a
  component adds its rules to its own module under `:where(:global([data-design='2']))`, which adds
  no weight, and asks `useNewDesign()` only when the markup or the text differs. `--link` is the
  accent as text or a line, `--accent` is for fills.
  Home is another page there (`pages/TonightPage.tsx`, loaded only with the new design): a wish, a
  deck, tickets. `hooks/usePosterTint.ts` colours the page from the poster in front: it sets
  `--tint` and `data-tint` on `<html>`, and every neutral is mixed from it in `tokens.css`.
  Where the markup is another one, the page asks `useNewDesign()` once, at the top, and renders
  its own component: `TitlePage` (film and series), `NewPlanner`, `NewPlan`, `NewLibrary`,
  `NewPeople`, `NewProfile`, `NewStats`, `Room/JoinTicket`. The data stays in the same hooks
  (`usePlanDraft`, `useLibraryMenu`, `useDashboardStats`), so the two designs can't disagree.
  Only there: `/catalog` (both kinds on one page, `utils/catalog.ts` takes half of every page from
  each) and `/notifications`. `/lists` and `/users` lead to `/library` and `/friends`.
  `components/Cover` marks a picture from edge to edge with `data-cover` and `data-on-cover`: the
  header lies on it, and everything inside uses light-on-dark colours in both themes.
  Once the picture is scrolled away (`Layout/useOffCover.ts`), the header takes the theme's colours.
  Settings → Look (`shared/lib/look.ts`) turns off glass, the poster's colour or grain on this
  device: a list of words in `data-plain` on `<html>`, set before the first paint too.
- **`/ui`** (development only, not in a build) shows the base components in every state, with
  switches for the design, theme and language.
- `shared/styles/global.css`: motion (`--dur-fast/base/slow`, `--ease-out`, zeroed under
  `prefers-reduced-motion`), `prefers-contrast: more`, base element styles, the focus ring.
- `shared/styles/typography.module.css`: the type scale (Unbounded for display text, Onest for UI);
  component modules reuse it with `composes:`.
- Base components (`Button`, `IconButton`, `ButtonLink`, `TextField`, `Textarea`, `SelectField`,
  `Chip`, `Tabs`, `SegmentedControl`, `Card`, `PosterCard`, `RatingBadge`, `Skeleton`,
  `EmptyState`, `ErrorState`, `Banner`, `Toast`, `Dialog`/`BottomSheet`, …) each live in their
  own folder with a CSS Module. Dialogs use the native `<dialog>` element (`showModal()` gives
  the focus trap, Esc and the top layer).
- Layout: ≥ 1024px a sticky header with the main nav; below, a compact header and a bottom tab
  bar. Skip link to `#main`, TMDB attribution in the footer (on phones only on the About page; sections without a tab are in the header's menu, `MoreMenu`).

### Global state: Redux Toolkit

```
<Provider store={store}>
└── <BrowserRouter>
    └── <App>                       routes
```

| Slice         | State                                           | Written by                                              |
| ------------- | ----------------------------------------------- | ------------------------------------------------------- |
| `auth`        | `user` (serializable subset), `status`, `error` | auth listener, sign-in / sign-out thunks                |
| `library`     | entries by media key, `status`, `error`         | Firestore snapshot listener, guest storage, CRUD thunks |
| `preferences` | `theme`, `language`, `systemTheme`              | header toggle, settings page, `matchMedia` listener     |

- **Side effects live outside components** in RTK **listener middleware** (`store/listeners.ts`):
  - `onIdTokenChanged` → `auth/changed`;
  - on `auth/changed`, start or stop the Firestore subscription of the library (and merge the
    guest library on the first sign-in);
  - on `preferences/*` changes, save to `localStorage` (always, first-paint cache), write
    `users/{uid}.settings` for signed-in users and set `data-theme` / `lang` on `<html>`;
  - on `auth/changed`, watch `users/{uid}` and dispatch `preferencesSynced` when the account's
    settings differ (another device changed them). That action isn't written back (no echo).
- **Only serializable data goes into the store.** Firebase `User` objects and Firestore
  `Timestamp`s are converted in the service layer (ISO strings, plain objects).
- Components use the typed hooks `useAppSelector` / `useAppDispatch`, wrapped in feature hooks
  (`useAuth`, `useLibrary`, `useTheme`) so pages don't depend on the store's shape.
- **Memoized selectors** (`createSelector`) derive filtered lists and dashboard statistics.
- Until Firebase reports the first auth state, `auth.status` is `"loading"` and protected
  routes render a loader instead of redirecting.
- Lists and plans are **not** in the store: each page subscribes to what it shows through
  `useMyLists` / `useList` / `usePlan`, built on `useSubscription` (cleanup unsubscribes, a
  listener that resolves after unmount is closed at once, "loading" is derived from the key).

### Routing

```
<Route element={<AuthLayout />}>      split screen without the app header
  <Route element={<GuestRoute />}>      login, signup (signup → verify-email for new accounts)
  <Route element={<ProtectedRoute />}>  verify-email
<Route element={<Layout />}>
  index                         HomePage             (main bundle: the first screen)
  about                         AboutPage            (lazy)
  movies, series                CatalogPage          (lazy)
  movies/:id                    MoviePage            (lazy)
  series/:id                    SeriesPage           (lazy)
  library                       LibraryPage          (lazy)
  library/:mediaKey/edit        LibraryEditPage      (lazy)
  watchlist/*                   → redirect to /library (old links)
  lists/:id                     ListPage             (lazy; public: owner / editor / viewer / link visitor)
  planner/:id                   PlanPage             (lazy; public: owner / editor / viewer / link visitor)
  dashboard                     DashboardPage        (lazy; public: guests see their local library)
  <Route element={<ProtectedRoute />}>
    lists                       ListsPage            (lazy; My lists + Shared with me)
    lists/new, lists/:id/edit   ListFormPage         (lazy, edit = owner only)
    planner                     PlannerPage          (lazy)
    planner/new                 CreatePlanPage       (lazy; ?series=ID or ?list=ID preselects)
    <Route element={<ProfileLayout />}>              (lazy; shared sub-navigation)
      profile, profile/settings  ProfilePage, SettingsPage
      friends                    FriendsPage
    users                       UsersPage            (lazy, in ProfileLayout)
    users/:uid                  UserPage             (lazy)
    friends/:uid                FriendPage           (lazy)
    friends/invite/:code        FriendInvitePage     (lazy)
  offline                       OfflinePage          (lazy)
  *                             NotFoundPage
```

Lazy pages are wrapped in one `<Suspense fallback={<PageLoader />}>` inside `Layout`, so the
header stays visible while a chunk loads. React Router runs navigations in a transition, so after
the first load a page switch keeps the old page on screen until the new chunk is ready.

### Dashboard

- Numbers are pure functions in `utils/stats.ts` (no React, no Firestore), so each can be
  checked by hand: `libraryStats`, `byStatus`, `byMediaType`, `topGenres`, `planStats`,
  `sessionsByWeekday`, `upcomingSessions`, plus `parsePeriod` / `periodStart`.
- The library half is a `createSelector` (`store/statsSelectors.ts`, `selectLibraryDashboard`)
  keyed by the entries array and the period start day: `useAppSelector` runs after every
  dispatch, and the memoized selector returns the same object until one of those changes.
  Genres (TMDB names from `useGenres` for movie + tv) and plan figures (live sessions) live in
  hooks, so `useDashboardStats` derives them with `useMemo`.
- Plans come from `useDashboardPlans()`: `usePlans` + one listener per plan for all its sessions
  (no range, no collection group, no new index). Period, "this week" and "upcoming" are cut
  from that one list on the client, so switching the period reopens nothing.
- The period lives in the URL (`?period=30d|year`, anything else = all time). It scopes library
  entries by `updatedAt` (added or changed in the period) and sessions by their date;
  "Sessions this week" and "Active plans" are always current.
- Each section has its own state: skeleton tiles while the library loads, an error with retry
  per card (library sync, TMDB genres, plans), an empty state for a new user, and for guests a
  banner plus "Plans need an account" in the plan sections.
- Charts use **Recharts** (rings for status and movies vs series with a tooltip, the weekday
  columns, a twelve-week area graph) and **@number-flow/react** for animated numbers. Ranked
  bars, legend rows and the month activity grid stay plain markup: links with the value as text
  (`aria-label` = "Drama: 3 titles. Open in library") and a screen-reader sentence per chart.
  Colours (`--chart-*` in `global.css`) were checked for colour-blind separation and ≥ 3:1
  contrast in both themes. Recharts does not measure in jsdom, so tests give
  `ResponsiveContainer` an `initialDimension`.

### Sharing and roles in the UI

`/lists/:id` is outside `ProtectedRoute`, so a shared link opens for guests. The page doesn't
decide access: it opens the list document, and if the rules refuse, it shows the same 404 as
for a missing list (plus a hint to sign in or verify the email). When the read succeeds,
`roleOf(list, user)` (utils/sharing) picks the actions, mirroring the rules:

| Role         | Actions on the page                                         |
| ------------ | ----------------------------------------------------------- |
| owner        | Add titles, Share (ShareDialog), Edit, Delete               |
| editor       | Add titles, item notes / remove, Leave list                 |
| viewer       | Read-only Banner, Leave list                                |
| link visitor | Banner; _Copy to my lists_ (signed in) or _Sign in to copy_ |

`useList` waits for the session to be restored and keys its listener by user + verification,
so a member never sees a false "not found" while auth loads, and the listener reopens with new
credentials after sign-in or email verification. `ListPage` renders `<ListView key={id}>`, so
navigating to a fresh copy starts with fresh state. `ShareDialog` only talks through callbacks
(`useSharing`), and `PlanPage` reuses it for plans.

### Find by mood

- `/mood` (`MoodPage`) keeps the wish, the removed labels and the refinements in the address (`q`,
  `without`, `refine`), so each change is a step Back can undo. `moodService` remembers the answers of
  the visit: coming back from a title shows the same list without a request.
- The answer has up to ten titles; eight are shown, the rest replace what is refused with "Not this
  one". "Show more" asks again with the known titles in `exclude`.
- "Seen it" saves the title as watched, and watched titles are never suggested. The first answer is
  the same for everybody, so it can come from the cache; when fewer than five of it are left for this
  person, `findUnseen` asks once more with the known titles left out.
- Only with an account: the server answers 401 to anybody else. A guest sees why and the way to
  sign in, and comes back to the same wish.
- An experiment: nothing is sent before the person turns it on in Settings → Experiments
  (`storage/experimentsStorage.ts`, on this device only). Until then `/mood` shows what it is and the
  way to the switch, and keeps the wish. Once on, Home has a block with the field too.
- Ways in: Home, the last row of the header search, and the phone's menu.
- The server side is in `api/mood.ts` and `api/_lib/mood*.ts`. In development it needs
  `npm run dev:live` and `VITE_LIVE=true`; there the daily limit is off (`MOOD_NO_LIMITS`).

### Watching together

A room (`/room/<id>`) where a pause, a play and a seek by one person happen for everybody. Up to five
people, on a computer, with Player 3 only: it is the one that takes commands and tells the time.

- **An experiment** (`together`), like the search by mood: without it there is no button, and an
  invited person is asked for the consent at the door of the room.
- **The way in** (new design, `JoinTicket`): a ticket, its stub tears off, then the hall with the
  seats. The second tap lets the browser play the video with sound and may open the call at once.
- **Time together** (`togetherSince` in `RoomView`) is kept by the room, so a reload doesn't start it
  over; it does once somebody was alone. Whoever runs the room has a bar under the video: pause for
  everybody is the usual `pause`, "mute everybody" is a `mute` for each open microphone.
- **Who hasn't come** (`awaited` in `RoomView`): the room remembers the invited until they enter.
  "Remind" is the same invitation once more, at most once a minute and only by the friend who sent it:
  it renews the one notification of this room and sends a push with `renotify`, so the phone sounds.
- **The room decides** (`worker/room.ts`, a Durable Object behind `worker/rooms.ts`; messages in
  `api/_lib/room.ts`). It holds who is in, who runs the room, what is watched and the chat, and
  deletes all of it half an hour after the last person has left. Nothing of it is in Firestore.
- **Few messages.** Players report only changes: the film has begun to move, it stands still, it goes
  on. The room counts the time itself (`timeAt`), so the object sleeps while everybody just watches.
- **The player follows** (`utils/roomSync.ts`, used by `components/Room/RoomPlayer.tsx`). The player
  says the same "pause" for a tap and for our command, so a difference between what it does and what
  the room wants is the person's wish, unless we have just caused it. A difference in time above
  1.5 s is corrected by a seek, at most every ten seconds. The server's clock is compared with this
  device's (`RoomClient.now`).
- **Adverts** differ from person to person, so "ready" means that the film itself has moved. After a
  pause right behind the adverts the player shows one more; breaking off within a second of a start is
  therefore taken for an advert ("loading"), not for a pause.
- **Waiting.** The film starts when everybody is ready; after 30 s without them. A video that stands
  for two seconds holds everybody, for 20 s at most. Whoever comes later or reloads catches up.
- **Who controls:** everybody while there are up to three, otherwise whoever runs the room. Commands
  carry the number of the state they were made in (`seq`), so a late one is dropped.
- **Cinema mode** covers the site with the same elements by CSS. The iframe never moves in the page:
  a moved one would load again.
- **The call** (`services/callService.ts`, its own chunk) is WebRTC from browser to browser, everybody
  with everybody; the room only passes on how to connect. In every pair the smaller uid calls. Opus at
  32 kbit/s, next to nothing in silence and nothing with the microphone off. People in a call learn
  each other's IP address, as in any direct call.
- **Who moderates the call:** whoever runs the room turns somebody's microphone off (`mute`) or closes
  the call for them (`voice-access`, kept in the room, so coming back doesn't open it). Nobody can turn
  another person's microphone on. The others' pages don't play a muted person, whatever is sent.
- **The question** "in the voice chat: …" (`VoiceInvite`) is asked once; any answer is for good in this
  tab and room, and without one it comes back only when somebody else joins.
- **Noise** (`services/cleanVoice.ts`): the microphone goes through RNNoise in an audio worklet before
  it is sent, loaded with the call (~220 kB) and only when wanted. Everybody switches it for their own
  microphone; the choice stays on the device. When the filter can't start or breaks, the call goes on
  with the plain microphone. It takes away noises, not other people's speech or the film's sound.
- In development it needs `npm run dev:live` in a second terminal and `http://movietime.localhost:5173`
  (Player 3 refuses plain `localhost`). Two people need two browsers: the player doesn't start in two
  windows of one.

### The introduction

`/welcome` shows in five scenes what Movietime is for (new design only). Home sends there whoever
opens it for the first time; a link to a film, a plan or a room opens what it leads to. The mark is
`movietime.intro.v1` in `localStorage` (`storage/introStorage.ts`): `prepareIntro()` in `main.tsx`
sets it to `new` or, when an earlier visit has left something behind, to `seen`, and it becomes
`seen` at the end, by Skip, or with a signed-in account. The About page opens it again. Until
somebody chooses a language, the app takes the browser's.

### Movietime on a TV: what is being tried

`/tvbeta` is `/tv` with `hooks/usePointerSteps.ts`, for browsers that keep the remote's arrows and
move a pointer: movement becomes arrows for `handleRemoteKey`, a press anywhere is OK on what has the
focus. After the first press it asks for a pointer lock, so that the edge of the screen doesn't stop
the movement. A line at the bottom tells what the TV really sends. What works moves to `/tv`.

### Movietime in an app on the TV

A page can't switch off the pointer of a Samsung browser, which keeps the arrow keys. Media Station X
from the TV's store opens an address in its own web view, where the keys reach the page: it reads
`public/msx/start.json`, and the `link:` in it leads to `/tv`. Its `parameter` is required, so
`home.json` is a screen with one button, for coming back. Back is an ordinary key there
(`isBackKey`).

### Friends

- **Two ways in:** a personal link (`/friends/invite/<code>`, survives sign-up and sign-in through
  the normal redirect) or a request to an email. Both need a verified email.
- `useFriends` joins three live sources: `friendships`, then a `people` card and the online status
  document per friend. `useFriendships` alone is enough where only the relation matters.
- **Friend page** (`/friends/:uid`): tabs Lists, Planner and Library. Friends see public lists and
  plans; the library tab is locked until both are close friends. It reuses `ListCard`, `Agenda`,
  `CalendarMonth` and `LibraryGrid` in read-only form.
- `roleOf` gives a close friend the role `friend` on a private list or plan: read-only, like a
  link visitor. When the friendship ends, `useStillReadable` closes the open page.
- **Online status** comes over the live connection, not from a database. Each open tab of a
  signed-in person with friends holds one WebSocket (`services/liveService.ts`, kept open by
  `LiveConnection` in the layout) to that person's own Durable Object (`worker/live.ts`, the logic
  in `worker/person.ts`). When the first tab connects or the last one closes, the object tells the
  objects of the friends, and they pass it on to their tabs.
  - The server decides who is a friend: the object reads `friendships` itself when a tab connects
    and when a tab says that they changed.
  - A reload doesn't blink: "offline" waits 10 seconds. A connection that died without a word is
    found by a check every 2 minutes, because the page says "ping" every 30 seconds. Cloudflare
    answers that by itself, so the object sleeps meanwhile.
  - A tab hidden for a minute hangs up and comes back when it is shown.
  - Without a connection everything else works, and no status is shown.
  - Messages are typed in `api/_lib/live.ts`; both sides ignore types they don't know.
- **Users** (`/users`): people who chose to be shown, by name, 12 at a time (`useDirectory`), each
  with their newest public lists. The search matches the beginning of the name, which is all
  Firestore can do. `useKnownPeople` tells whether to offer Add, Cancel, Accept or the friend
  page; `/users/:uid` of a friend redirects to `/friends/:uid`. Plans are not shown there.
- **Push:** `/api/push-notify` with `kind: "friend"` reads the request or friendship back with the
  caller's own token and sends only if that document says it has just happened.

### Notifications and invitations

`addMember` (sharingService) is one `writeBatch`: the `roles` / `memberEmails` change and a
`notifications/{id}` document keyed by the lowercase `toEmail`. The rules accept the
notification only together with that change (`getAfter` on the list or plan), so an owner
cannot message arbitrary addresses. Nothing checks whether an account exists: profiles stay
private (no email enumeration), and the notification waits until a user with that verified
email signs in. `NotificationBell` (lazy chunk in the header, shown only for a verified email)
reads them with `useNotifications` → `useSubscription` → `onSnapshot` on
`where toEmail == me orderBy createdAt desc limit 30` (index in `firestore.indexes.json`).
_Decline_ is the normal leave write plus the deletion of the notification in one batch.

A friend is invited by account (`Invitee` is an email or a uid with a name): the owner never sees a
friend's email, so the uid takes its place in `roles` and `memberEmails`, and `toUid` in the
notification. A new plan invites people as it is created (`useInvitePeople`): friends are told in
the app, an email gets a link that the plan's page shows, because no letters are sent.

For people outside the app, `ShareDialog` shows `InviteLink` after an invite (and from the
member menu): `/signup?invite=lists/<id>&email=<email>`. `parseInvite` accepts only
`lists|plans/<id>` (letters, digits, `-`, `_`), so the parameter cannot become an open redirect; `GuestRoute`
turns it into the list or plan path, and the existing redirect chain (sign-up → verify email →
continue) brings the user there. The link is copied, passed to `navigator.share` where it
exists, or put into a `mailto:` with a subject and body from the `sharing` dictionary.

### Planner

- `usePlans` merges two listeners (my plans, plans shared with my verified email).
  `usePlanner(month)` adds one sessions listener per plan for the visible month grid and one for
  today; the key holds only plan ids and the range, so a counter change doesn't reopen them, and
  sessions are joined with the latest plan objects in `useMemo`.
- The stepper keeps all choices in state and derives everything else on render
  (`buildSchedule` → `planSummary`), so the live preview can't go stale.
- The calendar switches with `useMediaQuery`: month grid with posters ≥ 1024 px, dot chips
  768–1023 px, an agenda by day below. Month and filter live in the URL (`?month=2026-11&show=mine`).
- Session actions are awaited batches; the snapshot updates the page, failures come back as a
  toast. Skip has no confirm dialog because it can be undone (toast and row).
- The schedule step offers one-tap weekday presets (`WEEKDAY_PRESETS` in `utils/planner.ts`), an
  own time for some weekdays and a line with the number of sessions and the finish date, taken
  from the same `planSummary` as the preview. In the preview, edits (move a session to another
  day, change a time, leave a film out, reorder films) are pure functions in
  `utils/previewEdits.ts` over the built sessions, so "Reset changes" just drops them.
- A plan page with pending sessions before today shows a banner built from `missedSessions`;
  "Continue from today" calls `rescheduleSession(plan, firstMissed, today, true)`, which moves
  that session and every later pending one by the same number of days.
- A movie list is a plan of kind `list`: viewers like films and suggest another film for an
  evening (`marathonVotesService`); the owner accepts or replaces it, and the notice goes
  through the same notification and push path as sharing.
- Home "Up next" and the header "Tonight" chip are lazy components (`useUpcoming`), so the
  planner hooks and Firestore never load for guests.

### Internationalization

- Dictionaries are plain JSON files in `public/locales/<lang>/<namespace>.json`, not part of the JS
  bundle. `src/shared/i18n/index.ts` initialises i18next **before the first render** (`main.tsx`) with the
  current language and the `common` namespace (plus `home` on `/`), fetched in parallel. A small
  backend module turns "language + namespace" into `fetch('/locales/<lang>/<ns>.json?v=<build id>')`.
  The build id (`__BUILD_ID__`, `vite.config.ts`) is in the URL because files in `public/` keep
  their names: a new deploy changes the URL, so nobody keeps an old dictionary. Translators can
  edit the JSON without touching the app code.
- Namespaces follow features, not pages: `common`, `auth`, `home`, `catalog`, `library`, `lists`,
  `sharing`, `planner`, `dashboard`, `profile`. A component names what it needs
  (`useTranslation('planner')`); a missing namespace suspends into the Suspense boundary in
  `Layout`, so a page appears once its texts are there.
- The language lives in the `preferences` slice. A listener calls `setLanguage()`, i18next loads the
  dictionaries of the namespaces in use and only then switches — the screen changes once, with no
  flash of keys and no reload. `<html lang>` follows from i18next's `languageChanged`.
- Types: `src/shared/i18n/i18next.d.ts` imports the English JSON from `public/locales`, so `t('nav.hme')` fails the build.
  `npm run check:locales` checks that ru and kk have exactly the keys of en (no fallback language is
  loaded, to keep the first load small).
- The new design calls a list a shelf. `shelves.json` holds only the texts that say so, by namespace;
  the backend lays them over a dictionary while the new design is on. `check:locales` makes sure that
  each has a text to replace. Once the old design is gone they move into the dictionaries.
- Plurals use i18next's `_one/_few/_many/_other` keys; Russian has all four, English two, Kazakh
  nouns stay singular after numbers.
- Dates, numbers, relative time and language names go through `Intl` with the current locale
  (`shared/lib/format`, `calendar`, `relativeTime`). Chrome ships no Kazakh data, so `shared/i18n/intl.ts`
  falls back to Kazakh month/weekday tables and Russian number rules there.
- Option lists that live in constants (`SORT_OPTIONS`, statuses) use `translatedOption()`: the label
  is a getter, looked up on each render.
- `.ics` export stays as is.

### Code splitting

`vite.config.ts` gives Rolldown two groups and lets it split the rest per lazy page:

| Chunk                   | Size (min) | Loaded                                                              |
| ----------------------- | ---------- | ------------------------------------------------------------------- |
| `index` (main)          | ~240 kB    | Always: React, Redux, Firebase Auth, layout, Home                   |
| `router`                | ~47 kB     | Always; its own group, so it stays cached across deploys            |
| `shared`                | big        | Modules used by two or more pages (and over 30 kB together), merged |
| One chunk per lazy page | 1–15 kB    | First visit to that route                                           |
| Fonts (`woff2`)         | 10–120 kB  | By unicode range: a Latin page loads two files, Cyrillic adds more  |

Before the `shared` group, every module used by a few pages became its own file of a few hundred
bytes: the build was 230 files and one view of the home page took about 82 requests. Now the
build is 66 JS and CSS files (plus the font files) and the home page takes about 16. Static files
cost no Worker call, but each one is still a request a bot can repeat; see
[PROTECTION.md](PROTECTION.md).

Firebase Auth is needed on every page (header, route guards), Firestore is not. So
`services/firebase.ts` creates only the app and `auth`, `services/firestore.ts` creates `db`,
and the sign-in thunks load the profile service with `await import(...)`. Splitting the
Firestore SDK itself by hand with `codeSplitting` groups builds but breaks its module init order
at runtime (it was tried), so it stays as the bundler puts it and `build.chunkSizeWarningLimit` is 600. Home's "Shared with you", "Up next"
list and the header "Tonight" chip are their own lazy chunks.

### State map

| State                                     | Where                            | Why                                           |
| ----------------------------------------- | -------------------------------- | --------------------------------------------- |
| Signed-in user, profile, auth status      | Redux `auth` slice               | Needed by the header, routes and services     |
| Theme, language                           | Redux `preferences` slice        | Affects the whole tree and every TMDB request |
| Library entries                           | Redux `library` slice            | Used on many routes                           |
| Lists, list items, plans, sessions        | Page-level hooks (`onSnapshot`)  | Only the current page needs them              |
| Catalog search, filters, sort, page, size | URL (`useCatalogFilters`)        | Shareable, survives refresh and back/forward  |
| Library filters                           | URL                              | Dashboard links to filtered library           |
| Calendar month, dialogs, form values      | `useState` in the page/component | Local UI state                                |
| Dashboard numbers                         | `createSelector` / `useMemo`     | Derived; never stored                         |

### Realtime data

Firestore reads use `onSnapshot` through `useSubscription(key, subscribe)`: the hook calls
a `watch*` function from a service in an effect and returns the unsubscribe function as
cleanup. The same `{ status, data, error }` shape as `useFetch` keeps pages consistent. With the
persistent cache, snapshots come from IndexedDB first (instantly and offline), then from the
server.

Writes are optimistic by nature: the local cache fires the snapshot immediately, and the server
confirms later. A failed write (for example `permission-denied`) is shown as an error toast.

### Caching layers

| Layer                      | What                            | Strategy / invalidation                                         |
| -------------------------- | ------------------------------- | --------------------------------------------------------------- |
| Browser, `_headers`        | `/assets/*` (hashed names)      | `immutable`, one year; `index.html` and `sw.js` are revalidated |
| Cloudflare edge            | `/api/tmdb/*` answers           | Normalised key, 10 min to 7 days by path (`worker/cache.ts`)    |
| Service worker precache    | App shell, JS/CSS chunks, icons | Versioned by the build; new SW activates on update              |
| Service worker runtime     | TMDB API responses              | Network-first, fallback to cache offline                        |
| Service worker runtime     | TMDB images                     | Cache-first, max entries + max age                              |
| Firestore persistent cache | User data                       | Kept in sync by snapshots; offline writes queued                |
| `localStorage`             | Guest library, preferences      | Written on change                                               |

## Implementation details

All planned phases are in place: TypeScript, UI foundation, auth, routing, movies, library,
lists, sharing, planner, dashboard, profile, i18n, PWA and tests. Web push, email through Resend,
the calendar feed, people and franchise pages, shared marathons and the Cloudflare Worker came
after (see "Hosting and the Worker" below). The sections above describe the design; the ones below show how it maps to the code.

### Routes and render tree

| Route                                     | Page                             | Access                    |
| ----------------------------------------- | -------------------------------- | ------------------------- |
| `/`                                       | `HomePage`                       | public                    |
| `/about`                                  | `AboutPage`                      | public                    |
| `/login`, `/signup`                       | `LoginPage`, `SignupPage`        | guests only               |
| `/movies`, `/series`                      | `CatalogPage mediaType`          | public                    |
| `/movies/:id`, `/series/:id`              | `MoviePage`, `SeriesPage`        | public                    |
| `/person/:id`, `/collection/:id`          | `PersonPage`, `CollectionPage`   | public                    |
| `/verify-email`                           | `VerifyEmailPage`                | signed in, not verified   |
| `/library`, `/library/:mediaKey/edit`     | `LibraryPage`, `LibraryEditPage` | public (local for guests) |
| `/lists`, `/lists/new`, `/lists/:id/edit` | lists management                 | signed in                 |
| `/lists/:id`                              | `ListPage`                       | owner, members, link      |
| `/planner`, `/planner/new`                | planner                          | signed in                 |
| `/planner/:id`                            | `PlanPage`                       | owner, members, link      |
| `/dashboard`                              | `DashboardPage`                  | public (local for guests) |
| `/profile`, `/profile/settings`           | `ProfileLayout` → children       | signed in                 |
| `/friends`                                | `FriendsPage` in `ProfileLayout` | signed in                 |
| `/users`                                  | `UsersPage` in `ProfileLayout`   | signed in                 |
| `/users/:uid`                             | `UserPage`                       | signed in                 |
| `/friends/:uid`                           | `FriendPage`                     | signed in, friends        |
| `/friends/invite/:code`                   | `FriendInvitePage`               | signed in                 |
| `/offline`                                | `OfflinePage`                    | public                    |
| `*`                                       | `NotFoundPage`                   | public                    |

The full route tree with lazy boundaries is in [Routing](#routing). The render tree below shows
the catalog, details and library pages; the planner, lists and dashboard pages follow the same
shape (a page component, a hook that owns the data, presentational components).

```
<BrowserRouter>
└── <App>
    └── <Layout>                            header, nav, footer, <Suspense> around <Outlet>, <LibraryNotice>
            ├── <HomePage>
            │   ├── <HomeHero> (guests) | <UpNextSection>, <ContinueWatching> (users)
            │   ├── <TrendingSection> → <SegmentedControl>, <PosterRow> → <PosterCard>
            │   └── <HeatmapTeaser> → <HeatmapGrid> (inert preview)
            ├── <CatalogPage key={mediaType} mediaType>   /movies and /series
            │   ├── <SegmentedControl>      Movies ⇄ Series (keeps shared params)
            │   ├── <SearchBar>
            │   ├── <FilterBar> → <SelectField> ×6, <FilterChip>, <BottomSheet> (mobile)
            │   ├── <SkeletonGrid> | <ErrorState> | <EmptyState> | <MediaGrid> → <PosterCard>
            │   └── <Pagination pageSize>
            ├── <MoviePage>
            │   └── <MovieDetails key={id}>
            │       ├── <TitleHero actions={<LibraryButton>}>
            │       ├── <FactTiles>         director, budget, revenue, runtime
            │       ├── <WhereToWatch>, <Trailer>, <CastList>
            │       └── <MediaGrid layout="row">   recommendations
            ├── <SeriesPage>
            │   └── <SeriesDetails key={id}>
            │       ├── <TitleHero actions={<LibraryButton>}>
            │       ├── <EpisodeHeatmap> → <HeatmapGrid>, <EpisodePanel>
            │       ├── <SeasonList>, <WhereToWatch>, <Trailer>, <CastList>
            │       └── <MediaGrid layout="row">   recommendations (same component as the catalog)
            ├── <LibraryPage> → <Banner> (guest), <Tabs>, <SelectField>, <LibraryItem> | <LibraryGrid>, <Pagination>, <Toast>
            └── <LibraryEditPage> → <LibraryEntryForm key={entry.key}> → <RadioCards>, <ScorePicker>, <Textarea>, <Dialog>
```

### Where state lives and why

| State                                    | Where                                                                      | Why                                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Catalog filters, sort, page, size, query | URL search params (`useCatalogFilters`)                                    | Shareable links, refresh keeps them, back/forward walks through them                        |
| Text typed in the search box             | `useState` in `SearchBar`                                                  | Changes on every keystroke; only the debounced value is committed to the URL                |
| API responses + request status           | `useState` inside `useRequest` / `useEpisodeRatings`                       | Each component that needs data owns its request                                             |
| Library entries                          | Redux `library` slice (normalized by media key)                            | Title pages, library pages and Home all read it; guest or Firestore behind one API          |
| Library search, tab, type, genre, sort   | URL search params (`useLibraryFilters`)                                    | Refresh and links keep them; the dashboard links to a filtered library                      |
| Edit form values, "submitted" flag       | `useState` in `LibraryEntryForm`                                           | Local to the form until Save                                                                |
| Undo toast                               | `useTimedState` in the page / `LibraryButton`                              | Pure UI state that clears itself                                                            |
| Selected episode in the heatmap          | `useState` in `EpisodeHeatmap` (id only)                                   | The episode object is derived from loaded data, so it can't go stale                        |
| "Where to watch" country                 | `useState` in `WhereToWatch` + `localStorage` (`movietime.watchRegion.v1`) | Device habit, not account data: no rules, no Firestore; default from the interface language |
| Trailer playing                          | `useState` in `Trailer`                                                    | Pure UI state, reset per series by `key`                                                    |

Things that can be computed are **not** stored: filtered/sorted library (memoized selector), counts, total pages,
validation errors, `loading` status, best/worst episode, season averages.

### How API data reaches the UI

```
CatalogPage (mediaType from the route)
  URL ──► useCatalogFilters(mediaType) ──► { filters, query, page, size }
                                                │
  useCatalog ──► tmdbPagesFor(page, size)   e.g. size 40, page 3 → TMDB pages 5, 6
             ──► catalogPath(mediaType, filters, query, tmdbPage) per TMDB page
             ──► key = paths.join('\n')
                    │
  useRequest(key, load)
    └─ useEffect([key, attempt]) → tmdbGetAll(paths, { signal }) → mergeCatalogPages()
  { status, data: { items, totalPages, totalResults }, error, reload }
        │
        ├─ loading → <SkeletonGrid count={size}>
        ├─ error   → <ErrorState> + "Try again" (reload); filters stay in the URL
        ├─ empty   → <EmptyState> with a context-specific action
        └─ success → <MediaGrid items={data.items}> → <PosterCard> (props)
```

`MediaSummary` (`types/media.ts`) is the one shape cards and grids get: `fromMovie` and
`fromSeries` (`utils/media.ts`) map TMDB's `title`/`release_date` and
`name`/`first_air_date` into it.

The data isn't shown as-is. Genre ids are turned into names, unaired episodes are marked as
"not rated" instead of 0, season averages and best/worst episodes are computed, trailers are
picked by priority, specials are moved to the end, and a snapshot of each title (title, poster,
year, genres, runtime, episode count) is saved with its library entry, so the library renders
without TMDB requests.

### Library: one API, two backends

```
component ──► useLibrary().update(key, changes) ──► updateLibraryEntry thunk
                                                      │
              guest:  guestEntrySaved ──► reducer ──► listener ──► localStorage
              signed in: libraryService.updateEntry ──► Firestore local cache
                                                      └─► onSnapshot ──► accountLibrarySynced ──► reducer
```

- The listener in `store/libraryListeners.ts` reacts to the user changing (first auth result,
  sign-in, sign-out, another account). It cancels the previous run (`cancelActiveListeners`),
  merges a guest library into the account on first sign-in (batched, account entries win),
  subscribes with `onSnapshot`, and unsubscribes in `finally` when the next run cancels it.
- Writes for signed-in users are not awaited: the persistent cache fires the snapshot at once
  (also offline), and a rejected write (e.g. `permission-denied`) becomes an error toast.
- While the account library loads, title pages show a disabled library button: "Add" could
  otherwise overwrite an entry with a score and notes.
- Firestore rules validate every entry (known fields, status, score 1–10 in halves, notes ≤ 500, and the
  document id equals `mediaType_tmdbId`).

### React concepts in the code

#### Effects, dependencies and cleanup

| Effect                                  | Dependencies                      | Cleanup                                |
| --------------------------------------- | --------------------------------- | -------------------------------------- |
| `useRequest`: run a keyed loader        | `[key, attempt]`                  | `controller.abort()` + `ignore = true` |
| `useEpisodeRatings`: load all seasons   | `[seriesId, seasonsKey, attempt]` | aborts every batch with one controller |
| `SearchBar`: debounce commit to the URL | `[value, query]`                  | `clearTimeout`                         |
| `useDebouncedValue`                     | `[value, delay]`                  | `clearTimeout`                         |
| `useTimedState`: hide the undo toast    | `[value, ms]`                     | `clearTimeout`                         |
| `LibraryNotice`: hide the sync toast    | `[notice, dispatch]`              | `clearTimeout`                         |
| `Layout`: scroll to top on route change | `[pathname]`                      | none needed                            |

- **Stable dependencies.** Effects depend on strings, not on objects or arrays created during
  render. `useFetch` gets a path string; `useCatalog` joins its TMDB paths into one key, and
  `useRequest` reads the loader through `useEffectEvent`, so a new function each render doesn't
  restart the request. `useEpisodeRatings` turns the season list into
  `seasonNumbers.join(',')`, because a new array every render would re-run the effect forever.
- **No synchronous `setState` in effects.** `loading` isn't stored. Each result is saved together
  with the request key it belongs to, and if that key doesn't match the current request, the
  request is still loading.
- **Stale closures.** The debounce timer in `SearchBar` calls `onSearch` through
  `useEffectEvent`, so it always uses the latest callback without making it a dependency.

#### Race conditions

Typing "breaking bad" quickly, or clicking through pages fast, starts requests that can finish
out of order. Every request effect:

1. aborts the previous request through `AbortController` in its cleanup, and
2. sets an `ignore` flag, so a late response is dropped even if it slipped past the abort.

Combined with the 400ms debounce, a fast-typed query sends one request, and the UI always shows
the results for the current query.

#### Keys, identity and resetting state

- List keys are stable ids: TMDB `id` for series, `credit_id` for cast (one actor can play
  several roles), the media key (`tv_1396`) for library entries. Indexes are only used where the
  position _is_ the identity (skeleton placeholders, heatmap rows "episode N").
- `<CatalogPage key={mediaType}>`: /movies and /series render the same component in the same
  place; the key makes Movies ⇄ Series mount a fresh page (search input, sheet state).
- `<SeriesDetails key={id}>`, `<MovieDetails key={id}>`: going to a recommended title would otherwise reuse
  the component and keep its state, for example a trailer still playing. The key makes React mount
  a fresh instance.
- `<LibraryEntryForm key={entry.key}>`: the form copies the entry into state only on mount, so
  another entry gets its own instance instead of stale values.
- `SearchBar` updates its input during render when the URL query changes from outside (back
  button, clear). This follows React's "adjusting state when a prop changes" pattern instead of
  an effect.

#### Events, forms and immutable updates

- Controlled inputs everywhere: search, selects, radio group, textarea, autocomplete.
- Several setters in one handler (`setSearch` + `setPage(1)`) are batched into one re-render.
- Immutable updates: `[entry, ...prev]`, `prev.map(...)`, `prev.filter(...)`,
  `[...prev.slice(0, i), entry, ...prev.slice(i)]`, and `new URLSearchParams(prev)` for the URL.
- No direct DOM manipulation. The page `<title>` is rendered as JSX (React 19 hoists it into
  `<head>`). `window.scrollTo` and the `storage` listener are calls to browser APIs from effects
  and handlers.

### TMDB limitations and how they are handled

| Limitation                                                   | Handling                                                               |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `/search/*` can't filter by genre/rating/language or sort    | Search mode disables those controls and explains why. Year still works |
| A page is always 20 titles                                   | Size 40/60 loads 2/3 TMDB pages in parallel; repeats are dropped       |
| Budget, revenue, runtime are `0` when unknown                | Shown as "Unknown", not as $0                                          |
| `total_pages` can be 1000+, but pages above 500 return 400   | Pages are capped at 500, also when they come from the URL              |
| "Top rated" is dominated by shows with one 10/10 vote        | Rating sort and the rating filter require a minimum number of votes    |
| Discover "newest" includes announced shows dated years ahead | Newest sort is capped at today                                         |
| `append_to_response` accepts at most 20 sub-requests         | Seasons are split into batches of 20 and loaded with `Promise.all`     |
| Unaired episodes have rating `0`                             | Shown as "not rated", not as a bad score                               |

### Caching and invalidation (as implemented)

| What                        | Where                          | Rule                                                                                 |
| --------------------------- | ------------------------------ | ------------------------------------------------------------------------------------ |
| JS/CSS/HTML, icons, locales | Workbox precache (`src/sw.ts`) | Revisioned by the build; `cleanupOutdatedCaches()` drops old entries on activate     |
| Navigations                 | `NavigationRoute`              | Answered with the cached `/assets/shell.html`; falls back to `/offline`              |
| `/api/tmdb/*` (same origin) | `tmdb-api`, NetworkFirst       | 5 s network timeout, 200 entries, max age 1 day                                      |
| `image.tmdb.org`            | `tmdb-posters`, CacheFirst     | 300 entries, 30 days; asked with CORS, or Chrome counts ~7 MB for each               |
| `/assets/*` (chunks, fonts) | `app-files`, CacheFirst        | Hashed file names; fonts are self-hosted (`@fontsource-variable`), no Google Fonts   |
| Firestore                   | Persistent local cache         | Multi-tab; snapshots come from IndexedDB first, offline writes are queued and synced |
| Guest library, preferences  | `localStorage`                 | Written on change; `storage` events keep tabs in sync                                |

**Updates.** A new build gets a new precache manifest. The new service worker takes over as soon
as it is installed, without asking the page: if the old version cannot start, nothing on the page
could answer. An open page is not reloaded; `UpdatePrompt` shows a toast with "Reload", and the
next opening gets the new version anyway. If the open page needs a file that is gone,
`staleApp.ts` reloads it.

**Wrong files.** The host answers a missing `/assets/*` file with `index.html`, status 200 and a
one-year cache header (a real 404 would cost a Worker request per page view). Such an answer
stored as a script would break the app until a hard reload, so three things guard against it:
the worker checks every file before caching it (`isRightFile` in `src/sw.ts`), the precache holds
every file the app starts with (`manifestTransforms` in `vite.config.ts`), and a small script in
`index.html` downloads the files again and reloads when one of them did not load.

An install fails as a whole if one precached file fails, so every precached address must be
outside the Cloudflare challenge (`docs/PROTECTION.md`). That is why the worker uses
`/assets/shell.html`, a copy of `index.html` made by the build: `/index.html` itself is challenged.

**Reset.** `/reset.html` (`public/reset.html`, also `/reset` and a button in Settings) removes the
service worker, all caches, IndexedDB and the session and local storage, then opens the app. The
user is signed out; only a guest's library is kept, because it exists nowhere else.

### Analytics

Google Analytics 4 through Firebase (`services/analytics.ts`), only on the production host and never
for a browser that asks not to be tracked. Every route sends a `page_view` with a cleaned address
(`utils/analyticsPath.ts`) and a `content_group` ("movie page", "planner"…).

| Event                                            | When                                        | Parameters                   |
| ------------------------------------------------ | ------------------------------------------- | ---------------------------- |
| `open_picker`                                    | "Watch" was pressed                         | `content_type`, `content_id` |
| `watch`                                          | A video has been playing for 30 seconds     | `content_type`, `content_id` |
| `finish`, `next_episode`                         | Watched to the end; went on to the next one | `content_type`, `content_id` |
| `watch_on_tv`, `tv_linked`                       | Sent to the TV; a TV was linked             | the title for the first one  |
| `add_to_library`, `rate`                         | A title was added or scored                 | `content_type` only          |
| `search`, `mood_search`                          | A result was opened; a mood search answered | none, never the words        |
| `create_list`, `create_plan`, `sign_up`, `login` | As named                                    | `content_type` or `method`   |

Until the episode picker `watch` meant pressing the button; that is `open_picker` now. Standard
reports are a day or two behind (Realtime is not), and ad blockers cut off part of the visits.

### Hosting and the Worker

The site is served by one Cloudflare Worker (`wrangler.jsonc`). The built `dist/` is its static
asset bundle; `not_found_handling: single-page-application` answers any path that is not a file
with `index.html`, so deep links work on refresh. Only the paths in `run_worker_first` run code:

- `/api/*` goes to `worker/index.ts`, which imports the matching handler from `api/` on demand
  (a handler that cannot start only breaks its own route). The TMDB proxy is wrapped in the edge
  cache. `/api/calendar/<file>` is rewritten to `/api/ics?file=<file>`.
- `/__/*` is forwarded to `FIREBASE_AUTH_HOST` (`<project-id>.firebaseapp.com`), so Firebase's
  sign-in helper pages are served from our own domain and Google sign-in survives browsers that
  block third-party storage. The app uses its own host as `authDomain` on production
  (`src/utils/authDomain.ts`).

`vite.dev-api.ts` runs the same `api/` handlers in `npm run dev`, and the Vite dev proxy serves
`/api/tmdb`. Bots, scrapers and the rules against them are described in
[PROTECTION.md](PROTECTION.md).

### Tests

Vitest + Testing Library in `jsdom` (`vitest.config.ts`, `src/test/setup.ts`): 624 tests in 94
files. Test files sit next to the code: planner schedule and preview edits, dashboard stats,
catalog filters, validation, Redux slices, `useFetch` (race condition), `useDebouncedValue`,
`Pagination`, `ProtectedRoute`, the signup form and the schedule step, plus the server side
(`api/` handlers, the TMDB proxy allow-list, the edge cache in `worker/`). They need no network,
no Firebase and no environment variables. Firestore security rules were checked separately
against the emulator (not part of `npm test`).
