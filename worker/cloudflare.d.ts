// The few names of the Workers runtime this folder uses. The full type package replaces the
// global fetch types, which api/ shares with Node and the tests.

interface LiveSocket {
  readonly readyState: number
  send(text: string): void
  close(code?: number, reason?: string): void
  serializeAttachment(value: unknown): void
  deserializeAttachment(): unknown
}

declare class WebSocketPair {
  0: LiveSocket
  1: LiveSocket
}

declare class WebSocketRequestResponsePair {
  constructor(request: string, response: string)
}

declare module 'cloudflare:workers' {
  export interface DurableObjectState {
    storage: {
      get<T>(key: string): Promise<T | undefined>
      put(key: string, value: unknown): Promise<void>
      delete(key: string): Promise<boolean>
      deleteAll(): Promise<void>
      setAlarm(time: number): Promise<void>
    }
    waitUntil(promise: Promise<unknown>): void
    acceptWebSocket(socket: LiveSocket): void
    getWebSockets(): LiveSocket[]
    setWebSocketAutoResponse(pair: WebSocketRequestResponsePair): void
    getWebSocketAutoResponseTimestamp(socket: LiveSocket): Date | null
  }

  export abstract class DurableObject<Env = unknown> {
    constructor(ctx: DurableObjectState, env: Env)
    protected ctx: DurableObjectState
    protected env: Env
  }
}
