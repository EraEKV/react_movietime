// Resend sends only from a verified domain of our own, and *.workers.dev is not one. While this
// is off, the app neither offers nor asks for emails: invites are shared as a link, and push and
// in-app notifications keep working. Firebase's own emails (verification, reset) are separate.
export const EMAILS_ENABLED = import.meta.env.VITE_EMAILS_ENABLED === 'true'
