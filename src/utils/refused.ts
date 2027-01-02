/** The rules of Firestore said no, as opposed to a network that is gone. */
export const isPermissionDenied = (error: Error): boolean =>
  'code' in error && (error as { code: unknown }).code === 'permission-denied'

/**
 * For a listener that only adds to what the page has: refused, it has nothing to add, and the
 * page doesn't fail with it. It happens when the app is newer than the deployed rules.
 */
export const emptyIfRefused =
  <T>(onData: (items: T[]) => void, onError: (error: Error) => void) =>
  (error: Error): void => {
    if (isPermissionDenied(error)) onData([])
    else onError(error)
  }
