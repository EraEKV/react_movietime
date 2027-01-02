import type { Locale } from './layout.js'
import type { Role } from './templates.js'

// Text of the push notifications, in the language the subscriber had in the app. Short:
// a notification is read at a glance. Sentence case, no emoji.

export type PushKind = 'shared' | 'role'

const ROLE = {
  en: { editor: 'You can add and change titles.', viewer: 'You can view it.' },
  ru: { editor: 'Вы можете добавлять и менять фильмы.', viewer: 'Вы можете смотреть.' },
  kk: { editor: 'Сіз фильмдерді қосып, өзгерте аласыз.', viewer: 'Сіз қарай аласыз.' },
} satisfies Record<Locale, Record<Role, string>>

const TITLE = {
  en: {
    shared: (o: string, n: string) => `${o} shared “${n}” with you`,
    role: (o: string, n: string) => `${o} changed your access to “${n}”`,
  },
  ru: {
    shared: (o: string, n: string) => `${o} поделился(-ась) с вами «${n}»`,
    role: (o: string, n: string) => `${o} изменил(а) ваш доступ к «${n}»`,
  },
  kk: {
    shared: (o: string, n: string) => `${o} сізбен «${n}» тізімін бөлісті`,
    role: (o: string, n: string) => `${o} «${n}» тізіміне қолжетімділігіңізді өзгертті`,
  },
} satisfies Record<Locale, Record<PushKind, (owner: string, name: string) => string>>

export function pushMessage(
  locale: Locale,
  kind: PushKind,
  p: { owner: string; name: string; role: Role; path: string; tag: string },
) {
  return {
    title: TITLE[locale][kind](
      p.owner.slice(0, 80) || 'Movietime',
      p.name.slice(0, 120) || 'Movietime',
    ),
    body: ROLE[locale][p.role],
    url: p.path,
    tag: p.tag,
  }
}

// A film suggestion in a movie marathon: to the owner when a member suggests, to the author
// when the owner answers.
export type SuggestionPushKind = 'proposal' | 'accepted' | 'rejected'

const SUGGESTION_TITLE = {
  en: {
    proposal: (n: string, f: string) => `${n} suggests “${f}”`,
    accepted: (n: string, f: string) => `${n} accepted “${f}”`,
    rejected: (n: string, f: string) => `${n} declined “${f}”`,
  },
  ru: {
    proposal: (n: string, f: string) => `${n} предлагает «${f}»`,
    accepted: (n: string, f: string) => `${n} принял(а) «${f}»`,
    rejected: (n: string, f: string) => `${n} отклонил(а) «${f}»`,
  },
  kk: {
    proposal: (n: string, f: string) => `${n} «${f}» фильмін ұсынады`,
    accepted: (n: string, f: string) => `${n} «${f}» ұсынысын қабылдады`,
    rejected: (n: string, f: string) => `${n} «${f}» ұсынысынан бас тартты`,
  },
} satisfies Record<Locale, Record<SuggestionPushKind, (from: string, film: string) => string>>

const SUGGESTION_BODY = {
  en: (plan: string, kind: SuggestionPushKind) =>
    kind === 'proposal' ? `For “${plan}”. Open it to decide.` : `In “${plan}”.`,
  ru: (plan: string, kind: SuggestionPushKind) =>
    kind === 'proposal' ? `Для «${plan}». Откройте, чтобы решить.` : `В «${plan}».`,
  kk: (plan: string, kind: SuggestionPushKind) =>
    kind === 'proposal' ? `«${plan}» үшін. Шешу үшін ашыңыз.` : `«${plan}» ішінде.`,
} satisfies Record<Locale, (plan: string, kind: SuggestionPushKind) => string>

export function suggestionMessage(
  locale: Locale,
  kind: SuggestionPushKind,
  p: { from: string; film: string; plan: string; path: string; tag: string },
) {
  return {
    title: SUGGESTION_TITLE[locale][kind](
      p.from.slice(0, 80) || 'Movietime',
      p.film.slice(0, 120) || 'Movietime',
    ),
    body: SUGGESTION_BODY[locale](p.plan.slice(0, 120) || 'Movietime', kind),
    url: p.path,
    tag: p.tag,
  }
}

// Friends: a request, an accepted one, and the two steps of becoming close friends.
export type FriendPushKind = 'request' | 'accepted' | 'close' | 'closeBoth'

const FRIEND_TITLE = {
  en: {
    request: (n: string) => `${n} wants to be friends`,
    accepted: (n: string) => `${n} is now your friend`,
    close: (n: string) => `${n} wants to be close friends`,
    closeBoth: (n: string) => `You and ${n} are close friends now`,
  },
  ru: {
    request: (n: string) => `${n} хочет добавить вас в друзья`,
    accepted: (n: string) => `${n} теперь у вас в друзьях`,
    close: (n: string) => `${n} предлагает стать близкими друзьями`,
    closeBoth: (n: string) => `Вы с ${n} теперь близкие друзья`,
  },
  kk: {
    request: (n: string) => `${n} сізбен дос болғысы келеді`,
    accepted: (n: string) => `${n} енді сіздің досыңыз`,
    close: (n: string) => `${n} жақын дос болуды ұсынады`,
    closeBoth: (n: string) => `${n} екеуіңіз енді жақын доссыздар`,
  },
} satisfies Record<Locale, Record<FriendPushKind, (name: string) => string>>

const FRIEND_BODY = {
  en: 'Open Movietime to see.',
  ru: 'Откройте Movietime, чтобы посмотреть.',
  kk: 'Көру үшін Movietime ашыңыз.',
} satisfies Record<Locale, string>

export function friendMessage(locale: Locale, kind: FriendPushKind, from: string) {
  return {
    title: FRIEND_TITLE[locale][kind](from.slice(0, 80) || 'Movietime'),
    body: FRIEND_BODY[locale],
    url: '/friends',
    tag: `friend:${kind}:${from.slice(0, 80)}`,
  }
}

const ROOM_TITLE = {
  en: (name: string) => `${name} invites you to watch together`,
  ru: (name: string) => `${name} зовёт смотреть вместе`,
  kk: (name: string) => `${name} бірге көруге шақырады`,
} satisfies Record<Locale, (name: string) => string>

const REMIND_TITLE = {
  en: (name: string) => `${name} is waiting for you`,
  ru: (name: string) => `${name} ждёт вас в комнате`,
  kk: (name: string) => `${name} сізді бөлмеде күтіп отыр`,
} satisfies Record<Locale, (name: string) => string>

/** An invitation to a room for watching together, or a reminder of it. */
export function roomMessage(
  locale: Locale,
  p: { from: string; title: string; id: string; again?: boolean },
) {
  return {
    title: (p.again ? REMIND_TITLE : ROOM_TITLE)[locale](p.from.slice(0, 80) || 'Movietime'),
    body: p.title.slice(0, 120),
    url: `/room/${p.id}`,
    tag: `room:${p.id}`,
    // Without it the phone would swap the text in silence.
    renotify: p.again === true,
  }
}
