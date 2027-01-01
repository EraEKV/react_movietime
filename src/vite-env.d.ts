interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string
  /** Public VAPID key for Web Push (the private one stays on the server). */
  readonly VITE_VAPID_PUBLIC_KEY?: string
  /** 'true' turns on the Resend emails (needs a verified domain of our own). */
  readonly VITE_EMAILS_ENABLED?: string
  /** 'true' opens the live connection in development (needs `npm run dev:live`). */
  readonly VITE_LIVE?: string
  /** 'true' connects the dev server to the local Firebase emulators. */
  readonly VITE_USE_EMULATORS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Set by vite.config.ts: changes on every build, used to bust the cache of /locales files. */
declare const __BUILD_ID__: string
