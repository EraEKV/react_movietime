# Movietime — Project Plan

This document describes Movietime: the scope, the features, the order of work and what may come
next (section 7). All planned phases are done and later work is merged: emails and web push, people and franchises,
shared movie marathons, the calendar feed, avatars, new dashboard charts and the move to
Cloudflare Workers with protection against bots (phases 17 to 27 in the roadmap).

Related docs:

- [DATA_MODEL.md](DATA_MODEL.md): TMDB resources, Firestore collections, security rules
- [API.md](API.md): service modules and their functions
- [ARCHITECTURE.md](ARCHITECTURE.md): routes, providers, state, React patterns
- [FIREBASE_SETUP.md](FIREBASE_SETUP.md): how to configure the Firebase project
- [CONTRIBUTING.md](CONTRIBUTING.md): branches and commit conventions

## 1. Idea

**Movietime is a planner for watching movies and TV series together.**

You discover titles from TMDB, track them in your personal library, collect them into named
lists, and turn a series (or a list of movies) into a **watch schedule** on a calendar. Lists
and schedules can be shared with friends, either as a read-only link or with an editor role.

What makes it different from a typical "movie catalog" project:

1. **Episode ratings heatmap**: every episode of every season colored by rating (already built).
2. **Watch Planner**: generates a calendar of viewing sessions from real episode data and
   updates your progress as you complete sessions.
3. **Shared lists and plans with roles**: owner / editor / viewer access, enforced by
   Firestore security rules, not only by the UI.

## 2. Entities

| Entity        | Source                          | Role                                        |
| ------------- | ------------------------------- | ------------------------------------------- |
| Title         | TMDB (movies + TV series)       | **Primary entity** (Items)                  |
| Library entry | Firestore `users/{uid}/library` | Personalized data (status, score, progress) |
| List          | Firestore `lists`               | **Secondary entity**: full CRUD             |
| Plan          | Firestore `plans`               | **Third resource**: business feature        |
| Session       | Firestore `plans/{id}/sessions` | Part of a plan: one viewing on one date     |
| Profile       | Firestore `users/{uid}`         | Account info and settings                   |
| Friendship    | Firestore `friendships`         | Two people; close friends when both agree   |

A title is identified by a **media key**: `${mediaType}_${tmdbId}`, for example `tv_1396`
(Breaking Bad) or `movie_27205` (Inception). The same key is used as the document id in the
library and in list items, so a title can't be added twice to the same place.

Full schemas: [DATA_MODEL.md](DATA_MODEL.md).

## 3. Features

### 3.1 Catalog (primary entity: Items)

- Two catalogs with the same UI: **Movies** (`/movies`) and **Series** (`/series`).
- Data comes from TMDB `/discover/movie` and `/discover/tv` (hundreds of thousands of records).
- Server-side search (`/search/movie`, `/search/tv`) with a 400ms debounce.
- **Filters (5 per catalog):**

  | Filter            | Movies                         | Series                   |
  | ----------------- | ------------------------------ | ------------------------ |
  | Genre             | `with_genres`                  | `with_genres`            |
  | Year              | `primary_release_year`         | `first_air_date_year`    |
  | Minimum rating    | `vote_average.gte`             | `vote_average.gte`       |
  | Original language | `with_original_language`       | `with_original_language` |
  | 5th filter        | Max runtime `with_runtime.lte` | Status `with_status`     |

- **Sorting:** popularity, rating, vote count, newest, oldest.
- **Pagination with page size** 20 / 40 / 60. TMDB always returns 20 results per page, so a
  page size of 40 loads two TMDB pages in parallel (`Promise.all`) and joins them. This is still
  server-side pagination: nothing is filtered on the client.
- All of it lives in the URL (`useSearchParams`): `?q=&genre=&year=&rating=&lang=&status=&sort=&page=&size=`.
- Stale responses are dropped (AbortController + ignore flag), unchanged values don't refetch.

### 3.2 Title details

- `/movies/:id`: poster, backdrop, overview, release date, runtime, genres, rating, vote count,
  budget/revenue, cast, trailer, recommendations.
- `/series/:id`: everything above for TV, plus seasons and the **episode ratings heatmap**.
- Actions: add to library, change status, add to a list, **plan watching**.
- Invalid ids show a "not found" state, network errors show retry.

### 3.3 Authentication

- Firebase Authentication with **Email/Password** and **Google** (popup on desktop, redirect on phones and in the installed app).
- Signup validation: valid email, password ≥ 8 characters with at least one number and one
  special character, password confirmation, display name.
- After email signup a verification email is sent. Verification is required to receive shared
  access by email (see 3.6), because the security rules check `email_verified`.
- Session persists across reloads (Firebase default `browserLocalPersistence`).
- The `auth` slice in the Redux store holds `{ user, status, error }`. While Firebase restores the session, the
  app shows a loader instead of flashing the login page.
- `ProtectedRoute` redirects guests to `/login?redirect=<original path>`.
  `GuestRoute` redirects signed-in users away from `/login` and `/signup`.
- The header shows the avatar and a menu (Profile, Dashboard, Settings, Sign out).
  Unverified email accounts see a banner with "Resend email" and "I've verified".

### 3.4 Library (personalized data)

One record per title with your **status**
(plan to watch / watching / completed / dropped), **score** (1–10), **notes** and **progress**
(last watched season and episode).

- **Guests** keep the library in `localStorage`.
- **Signed-in users** keep it in Firestore `users/{uid}/library`.
- **On sign-in, the guest library is merged** into Firestore (titles that are already there
  are kept as they are), then local storage is cleared.
- Library page: search, status tabs, sort, pagination, filters from the URL so that the
  dashboard can link to `/library?status=completed&genre=18`.

### 3.5 Lists (secondary entity: full CRUD)

Named collections of titles, for example "Weekend movies" or "Anime with Dan".

- **Create** a list: name (required, 1–60 chars), description (≤ 300), emoji cover.
- **Read**: "My lists" and "Shared with me" on `/lists`, a list page at `/lists/:listId`.
- **Update**: rename, change description/emoji, add titles (search picker), write a note per
  title, remove titles.
- **Delete** a list (with confirmation; all its items are deleted in one batch).
- Validation, loading skeletons, error messages, success toasts. Data persists in Firestore.

### 3.6 Sharing with roles

Lists and plans can be shared in two ways at the same time:

1. **Link access**: `visibility: "link"` makes the list readable by anyone with the URL, even
   without an account. Signed-in visitors can **"Copy to my lists"**.
2. **Members with roles**: the owner adds a friend by email and picks a role:

   | Role       | List                                 | Plan                                 |
   | ---------- | ------------------------------------ | ------------------------------------ |
   | **owner**  | everything, incl. delete and sharing | everything, incl. delete and sharing |
   | **editor** | add / remove / annotate titles       | complete and reschedule sessions     |
   | **viewer** | read                                 | read                                 |

- **Notification and invite link.** Adding a member writes an in-app notification in the same
  batch (bell in the header, unread counter, _Open_ / _Mark as read_ / _Decline_). The app does
  not check whether the email has an account (that would let anyone probe which emails are
  registered), so the notification waits for the verified email. For people outside the app the
  share dialog offers an invite link (`/signup?invite=…&email=…`; copy, Web Share, mailto) that
  leads through sign-up and email verification to the list or plan. The dialog can also email
  that link (Resend, see "Email" in docs/FIREBASE_SETUP.md); a member whose role changes gets
  an email too, and a new account gets a one-time welcome email.
- The friend sees the shared item under **"Shared with me"** as soon as they sign in with that
  email. No invitation backend is needed.
- Roles are stored on the document (`roles: { "friend@gmail.com": "editor" }` plus a
  `memberEmails` array for queries) and **enforced by Firestore rules** using
  `request.auth.token.email`. A user who isn't a member gets `permission-denied` from the
  database even if they call the API directly.
- The owner can change a role or remove a member. A member can leave a shared item.

How it works in detail: [DATA_MODEL.md → Sharing](DATA_MODEL.md#sharing-and-roles).

### 3.6.1 Friends

- **Invite** with a personal link (friends at once) or a request to an email.
- **Users page**: people who chose to be shown there, with their public lists; add them right
  there. Nobody is shown until they press "Show me".
- **Online now** or "last seen", for friends only.
- **Friends** see each other's public lists and plans, i.e. the ones with link access on.
- **Close friends** see everything of each other: library with scores and notes, all lists, all
  plans. Both have to agree; either one ends it for both at once.
- Removing a friend removes all of this. Lists and plans shared by email stay shared.

**Idea, not built: watching together.** A shared room where pause, play and seek by one person happen
for everybody. Checked on 2027-01-02: Player 3 takes commands from the page (see the table below), so
this is possible with it. The room itself can use the WebSocket connection that online status has.

**The player** embeds `iframe.cloud/see/<id>`, the page that lists all the players of a title
(1, 2, 3, 8…). The other page, `/iframe/<id>`, has one plain player and a link to `/see`, so it only
added a step.

**The episode picker.** "Watch" first shows what to open: seasons as tabs, episodes as a row with
stills, the player and the voice-over (films have only the last two). It starts on the next unwatched
episode; stills and titles of unwatched ones are hidden until asked for. `/see` takes the players'
addresses from a third-party API that also answers our domain, so a player can be opened
directly in our own iframe, with the same sandbox. Checked on 2027-01-02 with six titles (two long
series, two anime, a new series, a film):

| Player | `season=2&episode=3` in the address                | What it reports to the page   |
| ------ | -------------------------------------------------- | ----------------------------- |
| 1      | opens that episode (once it asked for a captcha)   | not checked                   |
| 2      | opens that episode                                 | "ready", "started watching"   |
| 3      | opens that episode, also in a chosen translation   | play, pause, the current time |
| 8      | opens that episode, but not every title has a file | the episode                   |

- **Player 3 takes commands**: a JSON string through `postMessage`, `{"api":"play"}`, `{"api":"pause"}`,
  `{"api":"seek","value":900}` and `{"api":"duration"}` (the answer is an event with the real length).
  Play and pause take about 12 ms, a seek under a second. Player 8 only takes a pause.
- Player 3 refuses a page that hides its address (`referrerPolicy="origin"` is needed), and
  `localhost`: while developing open `http://movietime.localhost:5173`.
- The API only answers browsers and goes silent for 10-15 seconds now and then, sooner when asked
  often. So the episodes are shown without waiting for it, and it is asked five times in 13 seconds.
  After that "Watch" opens `/see`.
- **Going on from another device.** Player 3 tells the time, so the minute is saved in the library
  (`place`, for films `stoppedAt`) every two minutes, on a pause and when the page closes; the TV
  reports it through its own document. Players 2, 3 and 8 can be opened at a minute (`time`, `start`
  and `t` in the address), Player 1 can't.
- Some series are numbered through on TMDB (season 2 of One Piece starts with episode 62). The
  players have them as one season (`toPlayerEpisode`).
- **The end of an episode** (`utils/watchEnd.ts`): the start of the credits comes from TheIntroDB
  (`/api/credits`), otherwise 85% of the running time. Leaving the player after that means
  "finished". Nobody leaves: it is marked quietly 30 seconds into the credits, or at 95%. Only
  Player 3 marks anything; the others only offer the next episode. On an iPhone a pause counts as
  leaving, because the video plays in the system's own player.
- **On the TV** the chosen episode, player and translation arrive with the title. The TV isn't signed
  in, so it writes what was watched into its own document and the owner's open page moves it into the
  library.
- Nothing is asked ("did you finish?") and nothing is drawn over the video. After it one window under
  the video (on a phone at the bottom) says what was marked: score, next episode, done, undo. Scores
  of episodes can be turned off in Settings.
- **The TV** opens the player at once. The remote's Back leads to the picker (`components/Tv`), moved
  through with the arrows (`utils/remoteKeys.ts`); every step is an entry of the browser's history.
  The TV doesn't know the library: what comes before the episode the phone has sent counts as watched.
- Known limit: Player 3 remembers the last place itself and offers to continue there. Whoever accepts
  may end up on another episode than the one chosen here, and the page can't see that.

### 3.7 Watch Planner (custom business feature)

This connects the primary entity (TMDB titles and episodes) with the user's data (library,
lists) and creates new data (plans and sessions).

**Create a plan** from a series page, from the library, or from a list:

1. Pick what to watch:
   - a **series**: starts from the next unwatched episode in your library progress (or S1E1);
   - a **list of movies**: one movie per session, in list order.
2. Choose a start date, the weekdays (for example Mon / Wed / Fri), the time, and the pace
   (episodes per session, 1–10).
3. The planner loads every season from TMDB (batched `append_to_response`), skips specials and
   unaired episodes, and **generates the schedule**: a pure function
   `buildSchedule(episodes, options)` splits episodes into sessions and puts each on the next
   allowed weekday.
4. A preview shows the result: number of sessions, total hours, and the finish date. On confirm,
   the plan and all sessions are written in one Firestore batch, and the title is added to the
   library as "watching" if it isn't there yet.

**Use a plan:**

- `/planner` shows a month calendar and an agenda ("Today: Breaking Bad S2E3–E4, 20:00").
- **Complete a session** (batch write): the session becomes done, the plan's progress grows,
  your library progress moves to the last episode of the session. When the last session is done,
  the plan becomes `done` and the title becomes `completed` in your library.
- **Reschedule** a session to another date, optionally **shifting all later sessions** by the
  same number of days.
- **Skip** a session (moves its episodes to the end of the schedule).
- **Export** the plan to an `.ics` file for Google / Apple Calendar.
- Plans can be shared like lists, for example to watch a series together with a friend.

All of this changes stored data and the result is visible right away in the calendar, the
library, the profile activity and the dashboard.

### 3.8 Dashboard

`/dashboard` (public: guests see their local library, plans need an account), computed from the
user's real library and plans:

- **Statistics:** titles in library, completed titles, average score, hours watched,
  sessions planned this week, active plans.
- **Breakdowns:** titles by status, titles by genre (top 8), movies vs series,
  sessions by weekday.
- **Interactive:** a period filter (all time / 30 days / this year). Clicking a status or genre
  bar opens `/library` with that filter. Clicking an upcoming session opens its plan.

### 3.9 Profile

`/profile` (protected) with nested routes:

- `/profile`: avatar, name, email, sign-in providers, email verification state, member since,
  counts (library / lists / plans), **recent activity** (added titles, completed sessions,
  created lists).
- `/profile/settings`: edit display name, theme, language, send verification email again,
  sign out. Notification switches from the design stay out: there is no push.

| Profile part                          | How                                                                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Profile / Favorites / Purchases page  | `/profile`: account info, library / lists / plans counters (links), recent activity                |
| ≥ 1 page only for authenticated users | `/profile/*` (also Lists, Planner) behind `ProtectedRoute`; guests go to `/login`                  |
| Theme bonus, synced with the account  | `users/{uid}.settings` + listener; account wins on sign-in, live on other devices                  |
| Form states                           | Display name 1–40: inline error, focus on it, `aria-invalid` + `aria-describedby`, Saving… / Saved |
| Activity                              | `users/{uid}/activity`, validated by rules, newest 20 live; skeleton / empty / retry               |
| Language                              | EN / RU / KZ; applies at once, saved in the account (phase 11 translated the UI)                   |

### 3.10 Bonus features

| Bonus    | Plan                                                                                                                                                                                                                                                                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Theme    | Light / dark / system. CSS custom properties under `[data-theme]`. Guests: `localStorage`, users: `users/{uid}.settings.theme`.                                                                                                                                                                                                                                         |
| i18n     | `react-i18next` with **en / ru / kk**. The language is also sent to TMDB (`language=ru-RU`), so overviews and titles are translated; it's part of every request key, so switching refetches. ✅ Dictionaries are split by feature and loaded on demand; plurals for ru; `Intl` for dates and numbers; English overview when TMDB has none; language menu in the header. |
| Sharing  | Link sharing + roles (3.6).                                                                                                                                                                                                                                                                                                                                             |
| Planner  | Calendar planner (3.7), `.ics` export.                                                                                                                                                                                                                                                                                                                                  |
| Firebase | Auth, Firestore, security rules, offline persistence.                                                                                                                                                                                                                                                                                                                   |

**Web push (done, not FCM).** A friend gets a Web Push message when something is shared with
them or their role changes, even when the app is closed. Each person turns it on in Settings →
Notifications. Subscriptions are in a collection no client can read; the Worker endpoints
`/api/push` (subscribe) and `/api/push-notify` (send) use Firebase Admin and a VAPID key pair.
Firebase Cloud Messaging and scheduled reminders ("your episode starts in 15 minutes") are not
built: they need a scheduler, which the free plan does not give. "Tonight" in the header and "Up
next" on Home and the dashboard cover that need.

**Email.** Invitations, role-change notices and a one-time welcome email are sent through Resend
from Worker endpoints (`api/send-*.ts`), after the endpoint checks the caller's Firebase token.
They are **switched off** (`VITE_EMAILS_ENABLED`): Resend needs a verified domain of our own, and
the site now lives on `*.workers.dev`. Invite links, push and the bell do not depend on them.

**Protection against bots and scrapers.** See [PROTECTION.md](PROTECTION.md).

### 3.11 PWA and offline (mandatory)

- `vite-plugin-pwa` in **`injectManifest`** mode: the plugin generates the manifest (name,
  icons 192/512 + maskable, `display: standalone`, theme color) and the precache list, and the
  **service worker itself is our own `src/sw.ts`** written with Workbox modules, so every
  caching rule is visible in the code. An update prompt asks the user to reload when a new
  version is installed.
- Precached app shell and static assets.
- Runtime caching: TMDB API **network-first** (falls back to the last response offline),
  TMDB images **cache-first** with an expiration limit.
- Firestore offline persistence (`persistentLocalCache` + multi-tab manager): library, lists
  and plans are readable offline and writes are synced on reconnect.
- A dedicated `/offline` page shown when a required resource isn't cached.
- Online/offline indicator in the header (`useOnlineStatus`).

### 3.12 Tests

Vitest + React Testing Library + jsdom, `npm test`:

- **Pure logic:** `buildSchedule` / `shiftSessions` (planner), `parseFilters` /
  `toDiscoverParams`, signup validation, dashboard stats, `filterWatchlist`.
- **Redux:** reducers and selectors of the `auth`, `library` and `preferences` slices.
- **Hooks:** `useDebouncedValue` with fake timers, `useFetch` race condition (a slow old
  response must not overwrite a newer one) with a mocked `fetch`.
- **Components:** signup form validation messages, `ProtectedRoute` redirect, `Pagination`.
- 624 tests in 94 files (also server handlers, the TMDB proxy allow-list and the edge cache). Firestore security rules were checked by hand-written scripts against
  the emulator (owner, editor, viewer, unverified member, stranger, guest), not by `npm test`.

## 4. Pages and routes

| Route                   | Page               | Access    | Lazy |
| ----------------------- | ------------------ | --------- | ---- |
| `/`                     | `HomePage`         | public    |      |
| `/about`                | `AboutPage`        | public    | ✓    |
| `/mood`                 | `MoodPage`         | public    | ✓    |
| `/login`                | `LoginPage`        | guest     |      |
| `/signup`               | `SignupPage`       | guest     |      |
| `/movies`, `/series`    | `CatalogPage`      | public    | ✓    |
| `/movies/:id`           | `MoviePage`        | public    | ✓    |
| `/series/:id`           | `SeriesPage`       | public    | ✓    |
| `/library`              | `LibraryPage`      | public    | ✓    |
| `/library/:key/edit`    | `LibraryEditPage`  | public    | ✓    |
| `/lists`                | `ListsPage`        | protected | ✓    |
| `/lists/new`            | `ListFormPage`     | protected |      |
| `/lists/:listId`        | `ListPage`         | role/link |      |
| `/lists/:listId/edit`   | `ListFormPage`     | owner     |      |
| `/planner`              | `PlannerPage`      | protected | ✓    |
| `/planner/new`          | `PlanCreatePage`   | protected |      |
| `/planner/:planId`      | `PlanPage`         | role/link |      |
| `/dashboard`            | `DashboardPage`    | public    | ✓    |
| `/profile`              | `ProfilePage`      | protected | ✓    |
| `/profile/settings`     | `SettingsPage`     | protected | ✓    |
| `/friends`              | `FriendsPage`      | protected | ✓    |
| `/users`                | `UsersPage`        | protected | ✓    |
| `/users/:uid`           | `UserPage`         | protected | ✓    |
| `/friends/:uid`         | `FriendPage`       | protected | ✓    |
| `/friends/invite/:code` | `FriendInvitePage` | protected | ✓    |
| `/offline`              | `OfflinePage`      | public    | ✓    |
| `*`                     | `NotFoundPage`     | public    |      |

"role/link" pages are public routes: the page decides between owner, editor, viewer, and
"no access" from the document and the rules' answer.

## 5. Roadmap

Each phase is one feature branch and one PR (see [CONTRIBUTING.md](CONTRIBUTING.md)).
Small fixes between phases go straight to `main`.

| #   | Branch                                                                    | Scope                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | `main` ✅                                                                 | These docs and the README                                                                                                                                             |
| 0.5 | `refactor/typescript` ✅                                                  | Codebase migrated to TypeScript (strict), typed TMDB responses, `typescript-eslint`                                                                                   |
| 1   | `feat/ui-foundation` ✅                                                   | Design tokens (both themes), fonts, base UI components, header + mobile tab bar, Redux store with the `preferences` slice and theme listener, existing pages restyled |
| 2   | `feat/firebase-auth` ✅                                                   | `auth` slice, Firebase init, auth service, Login/Signup (email + Google), verification, protected/guest routes, user in header, profile document                      |
| 3   | `feat/routing` ✅                                                         | Home landing, About, catalog moved to `/series`, nested routes, lazy pages                                                                                            |
| 4   | `feat/movies` ✅                                                          | Movie catalog and details, shared media helpers, 5th filter, language filter, page size                                                                               |
| 5   | `feat/library` ✅                                                         | Watchlist → Library, Firestore sync, guest merge on sign-in                                                                                                           |
| 6   | `feat/lists` ✅                                                           | Lists CRUD and list items                                                                                                                                             |
| 7   | `feat/sharing` ✅                                                         | Link visibility, members and roles, "Shared with me", copy list, Firestore rules                                                                                      |
| 8   | `feat/planner` ✅                                                         | Schedule generation, calendar, complete / reschedule / skip, `.ics` export, plan sharing                                                                              |
| 9   | `feat/dashboard` ✅                                                       | Stats, breakdowns, filters and navigation                                                                                                                             |
| 10  | `feat/profile` ✅                                                         | Profile page, settings (theme, language, display name)                                                                                                                |
| 11  | `feat/i18n` ✅                                                            | en / ru / kk, lazy dictionaries per feature, plurals, `Intl` formats, TMDB language, header language menu                                                             |
| 12  | `feat/pwa` ✅                                                             | Manifest, service worker, caching, offline page, status indicator, update prompt                                                                                      |
| 13  | `feat/notifications` ✅                                                   | In-app notifications (bell, realtime), invite link (copy, Web Share, mailto), rules and index; web push stays out (see 3.10)                                          |
| 14  | `test/unit-and-component` ✅                                              | Vitest + Testing Library: logic, slices, hooks, components (see 3.12)                                                                                                 |
| 15  | `docs/final` ✅                                                           | Final README, screenshots, docs sync                                                                                                                                  |
| 16  | `feat/player` ✅                                                          | "Where to watch" from TMDB `/watch/providers` with the JustWatch credit; no streaming of our own (see 7.4)                                                            |
| 17  | `feat/web-push`, `feat/resend-emails` ✅                                  | Web Push on share and role change, invite / role / welcome emails through Resend, `FIREBASE_SERVICE_ACCOUNT` for the server                                           |
| 18  | `feat/people`, `feat/collections` ✅                                      | Person and franchise pages, TMDB aggregate credits, a marathon from a collection                                                                                      |
| 19  | `feat/planner-movies`, `feat/planner-preview`, `feat/planner-schedule` ✅ | One-film plans, editable preview (drag a session, leave a film out, reorder), own time per weekday, overlap warnings                                                  |
| 20  | `feat/calendar-feed` ✅                                                   | Secret `.ics` link with every session of your plans                                                                                                                   |
| 21  | `feat/shared-marathon` ✅                                                 | Likes and film suggestions on shared marathons, notices for them                                                                                                      |
| 22  | `feat/avatar` ✅                                                          | Emoji or cropped photo avatar stored in the profile                                                                                                                   |
| 23  | `feat/franchise-people`, `feat/movie-page` ✅                             | Continue a franchise, a director marathon, full crew, where to watch on plan rows                                                                                     |
| 24  | `fix/api-hardening` ✅                                                    | TMDB proxy allow-list, edge cache, capped bodies (see PROTECTION.md)                                                                                                  |
| 25  | `feat/dashboard-modern`, `feat/dashboard-charts-2` ✅                     | Recharts rings and graphs, animated tiles, month activity grid, hero with genre chips                                                                                 |
| 26  | `fix/google-auth-domain`, `fix/fewer-chunks` ✅                           | Google sign-in on our own domain, 230 → 66 build files, immutable static caching                                                                                      |
| 27  | `fix/design-audit-2` ✅                                                   | 44px touch targets, 4/8 spacing, weekday presets, finish line, catch-up banner, self-hosted fonts, compact phone header                                               |

## 6. How it works, in short

### 6.1 Architecture

- `src/shared` holds everything without business meaning (UI kit, generic hooks, helpers, the
  TMDB client, i18n, styles) and may not import from the rest of `src` (ESLint rule). The rest
  is split by kind: `pages` (one per route) and `components` render; `hooks` connect React to
  data; `services` talk to Firebase; `storage` is the only code that touches `localStorage`;
  `utils` holds pure domain logic with the unit tests.
- **State:** Redux Toolkit for what the whole app needs (`auth`, `library`, `preferences`) with
  listener middleware for side effects; the URL for what must be shareable (catalog and library
  filters); `useState` for local UI. Lists and plans stay in page-level hooks with Firestore
  listeners, because only one page shows them. Derived data (stats, filtered library) is
  computed with selectors or `useMemo`, never stored.
- **Data:** TMDB is read-only and fetched with `fetch` in `useFetch`/`useRequest`; user data is in
  Firestore (`users/{uid}/library`, `lists`, `plans` with sub-collections). A title snapshot is
  saved with each library entry, so lists render without TMDB requests.
- **Security:** roles live on the document and are enforced by Firestore rules, not by the UI;
  member access needs a verified email.
- **Bundle:** pages are lazy; Firebase Auth is in the main chunk, the Firestore SDK is loaded on
  demand; dictionaries load per feature. First-load JS is about 440 kB.

### 6.2 Caching, invalidation, PWA and offline

- **Layers:** Workbox precache for the app shell, JS, CSS, icons and dictionaries; TMDB API
  network-first (5 s timeout, 1 day); TMDB images cache-first (300 entries, 30 days); fonts
  stale-while-revalidate and cache-first; Firestore persistent cache for user data;
  `localStorage` for the guest library and preferences. Details:
  [ARCHITECTURE.md → Caching and invalidation](ARCHITECTURE.md#caching-and-invalidation-as-implemented).
- **Invalidation:** precache entries are revisioned by the build and old ones are deleted on
  activate. A new service worker takes over by itself, but an open page is reloaded only when the
  user presses "Reload" in the update toast, so a page is never swapped under the user. TMDB responses expire after a day.
  Firestore listeners keep the cache current by themselves.
- **Not verified in a browser:** the update prompt itself (it needs two consecutive builds).

## 7. What may come next

Ideas in the order they make sense; what is done is crossed out.

1. ~~**Episode picker** before the player starts~~: done (end of section 3.6.1).
2. ~~A WebSocket connection~~: done, for online status (`worker/person.ts`). Next uses: text chat,
   reactions and the signals that set up a voice call.
3. **Watching together** (next, `feat/watch-together`). A room for a film or an episode: pause, play
   and seek by one person happen for everybody.
   - Only with Player 3: the only one that takes commands and tells the time (section 3.6.1). A title
     without it can't be opened in a room.
   - Only with an account, the invited person as well. The link brings them back after signing in.
   - It starts when the video is ready for everybody: whoever is first waits. Ads differ from person
     to person, so "ready" means the time in the player has begun to move.
   - When somebody's video stops to load (its time stands still without a pause), the others are paused
     until it goes on. To decide: after how many seconds, and how long to wait for somebody who is gone.
   - Everybody is kept within about a second of each other by seeking.
   - Up to three people: all of them control the video. More: only the one who opened the room.
   - Live data goes through a Durable Object, as online status does.
   - Later: reactions, a chat (noisy with many people, so maybe only reactions then), the phone as a
     remote for the TV.
   - To check first: an iPhone (the first tap on "play" is probably needed there) and the TV.
4. **Search by mood in free words**: a first version is done: `/mood` and `POST /api/mood`. The look is not final.
   - Workers AI (`@cf/google/gemma-4-26b-a4b-it`) turns the words into limits, labels and ten titles,
     each with a reason. It was the best of six models on 18 requests in three languages: it follows
     the mood well, writes in all three, and costs about 24 of the 10,000 free neurons a day.
   - It is bad at facts, so `api/_lib/moodTitles.ts` looks every title up on TMDB and checks the
     running time, years, type and country there. When fewer than six are left, the catalogue adds
     titles by the same limits; those have no reason (`why: null`).
   - A new wish takes 4-12 seconds, sometimes longer; a repeated one comes from Redis at once.
5. **What needs an account.** The costly and the social parts do, looking around doesn't.
   - Needs one: watching together, search by mood and everything else with a language model, friends,
     lists and plans, sending to the TV, going on from another device.
   - Open to everybody: the catalogue, pages of titles and people, search, the player, a library on
     this device. This is what makes people stay, and what search engines see.
   - To do: `POST /api/mood` still answers guests (with a smaller daily limit), only the page hides it.
6. **Another database**: Neon (Postgres) with Prisma behind our own server code, instead of
   Firestore. About 4000 lines of services, the rules and the data would have to move, so it waits
   until there is a real need. A cache such as Redis would be a separate service.
7. **A page with all UI components, `/ui`**, only in development (not in the production build), right
   before the redesign. Buttons, fields, cards, chips, toasts, empty and error states next to each
   other, in every state, with switches for the theme and the language, so a change of colours or
   spacing is seen everywhere at once. Storybook was considered and is too much for one person and
   one app: about 45 component folders would need stories kept up to date, plus another build. It
   is worth another look when somebody else joins or a second project needs the components.

## Layered structure (FSD-like): `shared/` done, the rest is an idea

Done in `refactor/structure`: step 1 below. `src/shared` holds the UI kit, generic hooks,
domain-free helpers, the TMDB client, i18n, styles and app-wide types, and an ESLint rule keeps
it from importing the rest of `src`. Files were only moved (`git diff -M` shows renames);
first-load JS stayed the same. Full FSD looks too heavy for an app this size, so steps 2–3 are
not planned; the target below stays as a reference.

Kept outside `shared/` on purpose: `utils/calendar.ts` and `DatePicker` (they use the planner's
`Weekday` type), `CalendarMonth`, `ProgressRing`, `WeekdayToggle`, `ScorePicker` (planner and
library types), `useTheme` (reads the Redux store).

Reference target:

```
src/
├── app/        providers, router, store setup, global styles       (imports everything below)
├── pages/      one file per route: composition only
├── widgets/    big self-contained blocks: Header, TabBar, PlannerCalendar, ShareDialog…
├── features/   one user action each: add-to-library, share-list, create-plan, change-language…
├── entities/   what the app is about: media, library-entry, list, plan, user
│               (types + service + small UI such as PosterCard, RoleBadge)
└── shared/     no business meaning: ui/ (Button, Dialog, Menu…), lib/ (format, calendar,
                cx), api/ (tmdb, firebase), i18n/, hooks/ (useMediaQuery, useRequest), config/
```

Rules: a layer imports only from layers below it; a slice (a folder in `features/`, `entities/`…)
exposes a public `index.ts` and nobody reaches into its files; slices of one layer don't import
each other. Not every slice needs every segment (`ui/`, `model/`, `api/`, `lib/`): add folders
when there is a file for them, so there is no folder for the sake of a folder.

Order of work, each step one PR that moves files and changes imports only:

1. `shared/`: UI kit, generic hooks, `utils/` helpers without domain meaning, `api/tmdb`,
   `i18n/`, styles. Biggest win, lowest risk.
2. `entities/`: types, services and small views of media, library, list, plan, user.
3. `features/` and `widgets/`: split the large pages (`PlanPage`, `ListPage`, `DashboardPage`).
4. Enforce the direction of imports with an ESLint rule (`no-restricted-imports` per layer);
   done for `shared/`.

Dictionaries stay in `public/locales/`; the namespace per feature already matches the future
`features/` and `entities/` slices.
