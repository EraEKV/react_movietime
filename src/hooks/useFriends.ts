import { useEffect, useMemo, useState } from 'react'
import type * as FriendsService from '../services/friendsService'
import type { ListsReach } from '../services/listsService'
import type * as MailService from '../services/mailService'
import { useSubscription } from '../shared/hooks/useSubscription'
import type {
  Friend,
  FriendEvent,
  FriendInvite,
  FriendRequest,
  Friendship,
  PersonCard,
  Presence,
} from '../types/friends'
import type { LibraryEntry } from '../types/library'
import type { TitleList } from '../types/list'
import { offlineMessage } from '../utils/listErrors'
import { normalizeEmail } from '../utils/sharing'
import { useAuth } from './useAuth'
import { useFriendships } from './useFriendships'
import { loadListsService, useListAuthor } from './useLists'

/** Loaded on first use, like the other services: keeps Firestore out of the main chunk. */
const loadFriendsService = (): Promise<typeof FriendsService> =>
  import('../services/friendsService')

/** Friends need a verified email, like everything shared (the rules check it). */
export function useMe(): FriendsService.Me | null {
  const { user } = useAuth()
  const author = useListAuthor()
  return useMemo(
    () =>
      user?.emailVerified && user.email && author
        ? { uid: user.uid, name: author.name, email: normalizeEmail(user.email) }
        : null,
    [user, author],
  )
}

/** The current time, refreshed every half a minute: "online" runs out without any new data. */
export function useNow(ms = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(timer)
  }, [ms])
  return now
}

interface Details {
  cards: Record<string, PersonCard | null>
  presence: Record<string, Presence | null>
}
const NO_DETAILS: Details = { cards: {}, presence: {} }

/** Names, pictures and presence of several people: one listener each, filled in as they come. */
function useDetails(uids: string[], withPresence: boolean): Details {
  const key = uids.toSorted().join(',')
  const state = useSubscription<Details>(
    key ? `people:${withPresence}:${key}` : null,
    async (onData) => {
      const service = await loadFriendsService()
      let found = NO_DETAILS
      const put = (part: keyof Details, uid: string, value: PersonCard | Presence | null) => {
        found = { ...found, [part]: { ...found[part], [uid]: value } }
        onData(found)
      }
      // Someone who has just ended the friendship can't be read any more: simply unknown.
      const stops = uids.flatMap((uid) => [
        service.watchPerson(
          uid,
          (card) => put('cards', uid, card),
          () => put('cards', uid, null),
        ),
        ...(withPresence
          ? [
              service.watchPresence(
                uid,
                (presence) => put('presence', uid, presence),
                () => put('presence', uid, null),
              ),
            ]
          : []),
      ])
      return () => stops.forEach((stop) => stop())
    },
  )
  return state.data ?? NO_DETAILS
}

/** My friends with names, pictures and presence, live. `friends` is null until they load. */
export function useFriends() {
  const me = useMe()
  const friendships = useFriendships(me?.uid ?? null)
  const uids = useMemo(() => friendships.data?.map((f) => f.uid) ?? [], [friendships.data])
  const details = useDetails(uids, true)
  const friends = useMemo<Friend[] | null>(
    () =>
      friendships.data?.map((f) => ({
        ...f,
        card: details.cards[f.uid] ?? null,
        presence: details.presence[f.uid] ?? null,
      })) ?? null,
    [friendships.data, details],
  )
  return { status: friendships.status, retry: friendships.retry, friends }
}

const NO_REQUESTS: FriendRequest[] = []

/** Requests waiting for my answer (with the senders' pictures) and mine waiting for theirs. */
export function useFriendRequests() {
  const me = useMe()
  const incoming = useSubscription<FriendRequest[]>(
    me && `requests-in:${me.email}`,
    async (onData, onError) =>
      (await loadFriendsService()).watchRequests({ toEmail: me?.email ?? '' }, onData, onError),
  )
  const fromUsers = useSubscription<FriendRequest[]>(
    me && `requests-in:${me.uid}`,
    async (onData, onError) =>
      (await loadFriendsService()).watchRequests({ toUid: me?.uid ?? '' }, onData, onError),
  )
  const outgoing = useSubscription<FriendRequest[]>(
    me && `requests-out:${me.uid}`,
    async (onData, onError) =>
      (await loadFriendsService()).watchRequests({ fromUid: me?.uid ?? '' }, onData, onError),
  )
  // The same person may have asked both by email and from the Users page: one row is enough,
  // accepting it uses up both.
  const received = useMemo(() => {
    const all = [...(incoming.data ?? NO_REQUESTS), ...(fromUsers.data ?? NO_REQUESTS)]
    return all
      .filter((r, i) => all.findIndex((other) => other.fromUid === r.fromUid) === i)
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [incoming.data, fromUsers.data])
  const senders = useMemo(() => received.map((r) => r.fromUid), [received])
  const { cards } = useDetails(senders, false)
  return {
    incoming: received,
    outgoing: outgoing.data ?? NO_REQUESTS,
    cards,
    loading: [incoming, fromUsers, outgoing].some((r) => r.status === 'loading'),
  }
}

export function useFriendLists(uid: string, reach: ListsReach) {
  return useSubscription<TitleList[]>(`friend-lists:${uid}:${reach}`, async (onData, onError) =>
    (await loadListsService()).watchFriendLists(uid, reach, onData, onError),
  )
}

/** A close friend's whole library. */
export function useFriendLibrary(uid: string) {
  return useSubscription<LibraryEntry[]>(`friend-library:${uid}`, async (onData, onError) =>
    (await import('../services/libraryService')).watchLibrary(uid, onData, onError),
  )
}

/** The push is a courtesy on top of the bell: it never blocks or fails the action. */
function push(event: FriendEvent, to: Parameters<typeof MailService.sendFriendPush>[1]) {
  void import('../services/mailService')
    .then((mail) => mail.sendFriendPush(event, to))
    .catch(() => {})
}

/** What can be done with friends. Each resolves once the server has it, or rejects. */
export function useFriendActions() {
  const me = useMe()
  const run = async <T>(
    action: (service: typeof FriendsService, me: FriendsService.Me) => Promise<T>,
  ): Promise<T> => {
    if (!navigator.onLine) throw new Error(offlineMessage())
    if (!me) throw new Error('A verified email is needed.')
    return action(await loadFriendsService(), me)
  }
  return {
    send: async (email: string) => {
      await run((s, m) => s.sendRequest(m, email))
      push('request', { email: normalizeEmail(email) })
    },
    sendToUser: async (person: { uid: string; name: string }) => {
      await run((s, m) => s.sendRequestToUser(m, person))
      push('request', { uid: person.uid })
    },
    accept: async (request: FriendRequest) => {
      await run((s, m) => s.acceptRequest(m, request))
      push('accepted', { uid: request.fromUid })
    },
    deleteRequest: (request: FriendRequest) => run((s) => s.deleteRequest(request.id)),
    inviteCode: () => run((s, m) => s.myInviteCode(m)),
    loadInvite: (code: string) => run((s) => s.loadInvite(code)),
    acceptInvite: async (code: string, invite: FriendInvite) => {
      await run((s, m) => s.acceptInvite(m, code, invite))
      push('accepted', { uid: invite.ownerUid })
    },
    askClose: async (friend: Friendship) => {
      await run((s, m) => s.askClose(m, friend))
      push(friend.closeness === 'invited' ? 'closeBoth' : 'close', { uid: friend.uid })
    },
    endClose: (friend: Friendship) => run((s, m) => s.endClose(m, friend)),
    remove: (friend: Friendship) => run((s, m) => s.removeFriend(m, friend)),
  }
}
