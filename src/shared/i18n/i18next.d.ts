import 'i18next'
import type auth from '../../../public/locales/en/auth.json'
import type catalog from '../../../public/locales/en/catalog.json'
import type collection from '../../../public/locales/en/collection.json'
import type common from '../../../public/locales/en/common.json'
import type dashboard from '../../../public/locales/en/dashboard.json'
import type friends from '../../../public/locales/en/friends.json'
import type home from '../../../public/locales/en/home.json'
import type library from '../../../public/locales/en/library.json'
import type lists from '../../../public/locales/en/lists.json'
import type mood from '../../../public/locales/en/mood.json'
import type notifications from '../../../public/locales/en/notifications.json'
import type person from '../../../public/locales/en/person.json'
import type planner from '../../../public/locales/en/planner.json'
import type profile from '../../../public/locales/en/profile.json'
import type room from '../../../public/locales/en/room.json'
import type sharing from '../../../public/locales/en/sharing.json'
import type tv from '../../../public/locales/en/tv.json'
import type welcome from '../../../public/locales/en/welcome.json'

// English dictionaries describe the shape: t('nav.home') is type-checked, a typo fails the build.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: {
      collection: typeof collection
      common: typeof common
      auth: typeof auth
      catalog: typeof catalog
      dashboard: typeof dashboard
      friends: typeof friends
      home: typeof home
      library: typeof library
      lists: typeof lists
      mood: typeof mood
      notifications: typeof notifications
      person: typeof person
      planner: typeof planner
      profile: typeof profile
      room: typeof room
      sharing: typeof sharing
      tv: typeof tv
      welcome: typeof welcome
    }
  }
}
