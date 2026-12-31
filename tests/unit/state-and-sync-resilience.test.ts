import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const reactMock = vi.hoisted(() => ({
  effectCalls: [] as Array<{ fn: () => void | (() => void); deps: unknown[] | undefined }>,
  refs: [] as Array<{ current: unknown }>,
  refIndex: 0,
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useSyncExternalStore: <T,>(
      _subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
    ) => getSnapshot(),
    useRef: <T,>(initial: T) => {
      const idx = reactMock.refIndex++
      if (!reactMock.refs[idx]) {
        reactMock.refs[idx] = { current: initial }
      }
      return reactMock.refs[idx] as { current: T }
    },
    useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
      reactMock.effectCalls.push({ fn, deps })
    },
  }
})

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function makeResponse(body: string, status: number, contentType = 'application/json') {
  return new Response(body, {
    status,
    headers: { 'Content-Type': contentType },
  })
}

function installWindowStub(origin = 'http://localhost:3000') {
  const storage = new Map<string, string>()
  const listeners = new Map<string, Set<(event: unknown) => void>>()
  const channels: Array<{
    name: string
    onmessage: ((event: { data: unknown }) => void) | null
    postMessage: ReturnType<typeof vi.fn>
    close: ReturnType<typeof vi.fn>
  }> = []

  class MockBroadcastChannel {
    name: string
    onmessage: ((event: { data: unknown }) => void) | null = null
    postMessage = vi.fn()
    close = vi.fn()
    constructor(name: string) {
      this.name = name
      channels.push(this)
    }
  }

  const sessionStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value)
    },
    removeItem: (key: string) => {
      storage.delete(key)
    },
    clear: () => {
      storage.clear()
    },
  }

  const parentPostMessage = vi.fn()
  const selfPostMessage = vi.fn()
  const windowStub = {
    location: { origin },
    sessionStorage,
    BroadcastChannel: MockBroadcastChannel,
    dispatchEvent: vi.fn(),
    postMessage: selfPostMessage,
    parent: { postMessage: parentPostMessage },
    addEventListener: (type: string, cb: (event: unknown) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(cb)
    },
    removeEventListener: (type: string, cb: (event: unknown) => void) => {
      listeners.get(type)?.delete(cb)
    },
    emit: (type: string, event: unknown) => {
      for (const cb of listeners.get(type) ?? []) cb(event)
    },
  }

  vi.stubGlobal('window', windowStub)
  vi.stubGlobal('sessionStorage', sessionStorage)
  vi.stubGlobal('BroadcastChannel', MockBroadcastChannel)
  if (typeof globalThis.CustomEvent === 'undefined') {
    vi.stubGlobal(
      'CustomEvent',
      class {
        type: string
        detail: unknown
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type
          this.detail = init?.detail
        }
      },
    )
  }

  return { storage, channels, windowStub, selfPostMessage, parentPostMessage }
}

describe('Task 4: refreshClients race guard and error resilience', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('retains the newer request clients and surface when an older request resolves later', async () => {
    const first = createDeferred<Response>()
    const second = createDeferred<Response>()
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    vi.stubGlobal('fetch', fetchMock)

    const { refreshClients, useDemoState } = await import('@/lib/demo-state')
    const clientA = { id: 'client-a', full_name: 'Alice Chan' }
    const clientB = { id: 'client-b', full_name: 'Kelvin Wong' }

    const p1 = refreshClients('advisor')
    const p2 = refreshClients('client')

    second.resolve(makeResponse(JSON.stringify({ clients: [clientB] }), 200))
    await p2
    expect(useDemoState().clients.map((c) => c.id)).toEqual(['client-b'])
    expect(useDemoState().surface).toBe('client')

    first.resolve(makeResponse(JSON.stringify({ clients: [clientA] }), 200))
    await p1
    expect(useDemoState().clients.map((c) => c.id)).toEqual(['client-b'])
    expect(useDemoState().surface).toBe('client')
    expect(useDemoState().loaded).toBe(true)
    expect(useDemoState().error).toBe('')
  })

  it('does not let a stale rejected request overwrite newer successful state', async () => {
    const first = createDeferred<Response>()
    const second = createDeferred<Response>()
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    vi.stubGlobal('fetch', fetchMock)

    const { refreshClients, useDemoState } = await import('@/lib/demo-state')
    const p1 = refreshClients('advisor')
    const p2 = refreshClients('client')

    second.resolve(
      makeResponse(JSON.stringify({ clients: [{ id: 'client-b', full_name: 'Kelvin Wong' }] }), 200),
    )
    await p2

    first.reject(new Error('Stale timeout'))
    await p1

    expect(useDemoState().clients.map((c) => c.id)).toEqual(['client-b'])
    expect(useDemoState().surface).toBe('client')
    expect(useDemoState().error).toBe('')
    expect(useDemoState().loaded).toBe(true)
  })

  it('sets loaded=true, readable error, and resolves to [] when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('Network offline')))
    const { refreshClients, useDemoState } = await import('@/lib/demo-state')

    const result = await refreshClients('advisor')
    expect(result).toEqual([])
    expect(useDemoState().loaded).toBe(true)
    expect(useDemoState().error).toContain('Network offline')
  })

  it('sets loaded=true, readable error, and resolves to [] on non-JSON 502 HTML response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(makeResponse('<html>Bad Gateway</html>', 502, 'text/html')),
    )
    const { refreshClients, useDemoState } = await import('@/lib/demo-state')

    const result = await refreshClients('advisor')
    expect(result).toEqual([])
    expect(useDemoState().loaded).toBe(true)
    expect(useDemoState().error.length).toBeGreaterThan(0)
    expect(useDemoState().error).not.toMatch(/Unexpected token/i)
  })

  it('sets loaded=true, readable error, and resolves to [] on non-JSON 200 HTML response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(makeResponse('<html>Proxy Page</html>', 200, 'text/html')),
    )
    const { refreshClients, useDemoState } = await import('@/lib/demo-state')

    const result = await refreshClients('advisor')
    expect(result).toEqual([])
    expect(useDemoState().loaded).toBe(true)
    expect(useDemoState().error.length).toBeGreaterThan(0)
  })
})

describe('Task 4: mpfSharedFromConsents fail-closed expiry semantics', () => {
  it('returns false when MPF consent is missing on advisor and co_browse', async () => {
    const { mpfSharedFromConsents } = await import('@/lib/active-case')
    expect(mpfSharedFromConsents([], 'advisor')).toBe(false)
    expect(mpfSharedFromConsents(undefined, 'advisor')).toBe(false)
    expect(mpfSharedFromConsents([], 'co_browse')).toBe(false)
  })

  it('returns false for expired MPF consent on advisor/co_browse and true on client', async () => {
    const { mpfSharedFromConsents } = await import('@/lib/active-case')
    const nowMs = Date.parse('2026-12-31T00:00:00.000Z')
    const expired = [
      {
        pillar: 'mpf',
        shared_with_advisor: true,
        expires_at: '2026-01-01T00:00:00.000Z',
      },
    ]
    expect(mpfSharedFromConsents(expired, 'advisor', nowMs)).toBe(false)
    expect(mpfSharedFromConsents(expired, 'co_browse', nowMs)).toBe(false)
    expect(mpfSharedFromConsents(expired, 'client', nowMs)).toBe(true)
  })

  it('returns true for active or null-expiry shared MPF consent on advisor', async () => {
    const { mpfSharedFromConsents } = await import('@/lib/active-case')
    const nowMs = Date.parse('2026-12-31T00:00:00.000Z')
    expect(
      mpfSharedFromConsents(
        [{ pillar: 'mpf', shared_with_advisor: true, expires_at: '2027-06-01T00:00:00.000Z' }],
        'advisor',
        nowMs,
      ),
    ).toBe(true)
    expect(
      mpfSharedFromConsents(
        [{ pillar: 'mpf', shared_with_advisor: true, expires_at: null }],
        'advisor',
        nowMs,
      ),
    ).toBe(true)
  })
})

describe('Task 4: consumeClientSectionOpen intent preservation', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.unstubAllGlobals()
    installWindowStub()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns null and preserves stored intent when clientId does not match', async () => {
    const { queueClientSectionOpen, consumeClientSectionOpen } = await import(
      '@/lib/open-client-section'
    )
    queueClientSectionOpen('client-b', 'rails')

    expect(consumeClientSectionOpen('client-a')).toBeNull()
    expect(consumeClientSectionOpen('client-b')).toBe('rails')
    expect(consumeClientSectionOpen('client-b')).toBeNull()
  })

  it('removes malformed and expired stored entries', async () => {
    const { consumeClientSectionOpen } = await import('@/lib/open-client-section')
    const key = 'one-manulife:pending-open-section'

    sessionStorage.setItem(key, '{bad-json')
    expect(consumeClientSectionOpen('client-a')).toBeNull()
    expect(sessionStorage.getItem(key)).toBeNull()

    sessionStorage.setItem(
      key,
      JSON.stringify({ clientId: 'client-a', section: 'xray', at: Date.now() - 61_000 }),
    )
    expect(consumeClientSectionOpen('client-a')).toBeNull()
    expect(sessionStorage.getItem(key)).toBeNull()
  })
})

describe('Task 4: modeLabel calm copy and postAi hardening', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns calm non-vendor labels from modeLabel', async () => {
    const { modeLabel } = await import('@/lib/api-client')
    expect(modeLabel('live_vertex_ai')).toBe('Verified Records')
    expect(modeLabel('live_vertex_ai')).not.toMatch(/VERTEX/i)
    expect(modeLabel('auto_recovered')).toBe('Reference Cache')
    expect(modeLabel('auto_recovered')).not.toMatch(/AUTO-RECOVERED/i)
    expect(modeLabel('fallback')).toBe('Reference Cache')
    expect(modeLabel('fallback')).not.toMatch(/FAIL-SAFE/i)
    expect(modeLabel(undefined)).toBe('Advisory Reference')
    expect(modeLabel(undefined)).not.toMatch(/DEMO/i)
  })

  it('sends x-demo-surface=advisor for all advisor-only AI actions and not for knowledge', async () => {
    const fetchMock = vi.fn(async () =>
      makeResponse(JSON.stringify({ mode: 'fallback', data: { ok: true } }), 200),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { postAi } = await import('@/lib/api-client')

    for (const action of ['brief', 'drawdown', 'translate', 'debrief', 'battlecard-coach']) {
      await postAi(action, { clientId: 'c1' })
      const lastCall = fetchMock.mock.calls.at(-1) as unknown as [string, RequestInit]
      expect(lastCall[0]).toBe(`/api/ai/${action}`)
      expect((lastCall[1].headers as Record<string, string>)['x-demo-surface']).toBe('advisor')
    }

    await postAi('knowledge', { clientId: 'c1', question: 'VHIS?' })
    const knowledgeCall = fetchMock.mock.calls.at(-1) as unknown as [string, RequestInit]
    expect((knowledgeCall[1].headers as Record<string, string>)['x-demo-surface']).toBeUndefined()
  })

  it('handles non-JSON 502 HTML in postAi without throwing SyntaxError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(makeResponse('<html>Bad Gateway</html>', 502, 'text/html')),
    )
    const { postAi } = await import('@/lib/api-client')

    await expect(postAi('drawdown', { clientId: 'c1' })).rejects.toThrow(/502|Request failed/i)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(makeResponse('<html>Bad Gateway</html>', 502, 'text/html')),
    )
    try {
      await postAi('drawdown', { clientId: 'c1' })
      expect.unreachable('should throw')
    } catch (err) {
      expect(err).not.toBeInstanceOf(SyntaxError)
    }
  })
})

describe('Task 4: useOneManulifeSync ref stability, deduplication, and frame relay', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.unstubAllGlobals()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-31T10:00:00.000Z'))
    reactMock.effectCalls = []
    reactMock.refs = []
    reactMock.refIndex = 0
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('uses empty effect deps, reads latest callback via ref, and deduplicates within 250ms across BroadcastChannel and postMessage', async () => {
    const { channels, windowStub } = installWindowStub('http://localhost:3000')
    const { useOneManulifeSync } = await import('@/components/one-manulife/useOneManulifeSync')

    const cb1 = vi.fn()
    const cb2 = vi.fn()

    reactMock.refIndex = 0
    useOneManulifeSync(cb1)
    expect(reactMock.effectCalls).toHaveLength(1)
    expect(reactMock.effectCalls[0].deps).toEqual([])

    const cleanup = reactMock.effectCalls[0].fn()
    expect(channels).toHaveLength(1)

    // Simulate re-render with new callback identity
    reactMock.refIndex = 0
    useOneManulifeSync(cb2)
    expect(channels).toHaveLength(1)

    const msg = {
      type: 'CLIENT_REFRESH' as const,
      clientId: 'kelvin-1',
      tab: 'overview',
      surface: 'advisor' as const,
      timestamp: Date.now(),
    }

    channels[0].onmessage?.({ data: msg })
    windowStub.emit('message', {
      origin: 'http://localhost:3000',
      data: { channel: 'one-manulife-sync', payload: msg },
    })

    expect(cb1).not.toHaveBeenCalled()
    expect(cb2).toHaveBeenCalledTimes(1)
    expect(cb2).toHaveBeenCalledWith(msg)

    // After >250ms window, identical message delivers again
    vi.advanceTimersByTime(251)
    windowStub.emit('message', {
      origin: 'http://localhost:3000',
      data: { channel: 'one-manulife-sync', payload: msg },
    })
    expect(cb2).toHaveBeenCalledTimes(2)

    if (typeof cleanup === 'function') cleanup()
    expect(channels[0].close).toHaveBeenCalledTimes(1)
  })

  it('emitCaseSync stamps a single shared timestamp across BroadcastChannel and postMessage', async () => {
    const { channels, selfPostMessage, parentPostMessage } = installWindowStub(
      'http://localhost:3000',
    )
    const { emitCaseSync } = await import('@/components/one-manulife/EpistemicPrimitives')

    emitCaseSync('kelvin-1', 'proposal_sent')

    expect(channels).toHaveLength(1)
    const bcPayload = channels[0].postMessage.mock.calls[0][0] as { timestamp: number }
    const selfPayload = selfPostMessage.mock.calls[0][0].payload as { timestamp: number }
    const parentPayload = parentPostMessage.mock.calls[0][0].payload as { timestamp: number }

    expect(typeof bcPayload.timestamp).toBe('number')
    expect(selfPayload.timestamp).toBe(bcPayload.timestamp)
    expect(parentPayload.timestamp).toBe(bcPayload.timestamp)
  })

  it('relaySyncToSiblingFrames relays only to the other iframe and ignores foreign origin or channel', async () => {
    const { relaySyncToSiblingFrames } = await import('@/components/one-manulife/useOneManulifeSync')
    const advisorWin = { postMessage: vi.fn() }
    const clientWin = { postMessage: vi.fn() }
    const payload = { type: 'CLIENT_REFRESH', clientId: 'kelvin-1', timestamp: 12345 }

    relaySyncToSiblingFrames(
      {
        origin: 'http://localhost:3000',
        source: advisorWin as unknown as MessageEventSource,
        data: { channel: 'one-manulife-sync', payload },
      },
      'http://localhost:3000',
      [advisorWin, clientWin],
    )
    expect(advisorWin.postMessage).not.toHaveBeenCalled()
    expect(clientWin.postMessage).toHaveBeenCalledTimes(1)
    expect(clientWin.postMessage).toHaveBeenCalledWith(
      { channel: 'one-manulife-sync', payload },
      'http://localhost:3000',
    )

    relaySyncToSiblingFrames(
      {
        origin: 'https://evil.example',
        source: advisorWin as unknown as MessageEventSource,
        data: { channel: 'one-manulife-sync', payload },
      },
      'http://localhost:3000',
      [advisorWin, clientWin],
    )
    expect(clientWin.postMessage).toHaveBeenCalledTimes(1)

    relaySyncToSiblingFrames(
      {
        origin: 'http://localhost:3000',
        source: advisorWin as unknown as MessageEventSource,
        data: { channel: 'other-channel', payload },
      },
      'http://localhost:3000',
      [advisorWin, clientWin],
    )
    expect(clientWin.postMessage).toHaveBeenCalledTimes(1)
  })

  it('demo-stage relays messages only to the sibling iframe and avoids BroadcastChannel double-delivery when iframes are mounted', () => {
    const source = readFileSync(
      join(process.cwd(), 'app', 'demo-stage', 'page.tsx'),
      'utf8',
    )
    expect(source).toMatch(/event\.source\s*!==\s*.*contentWindow|relaySyncToSiblingFrames/)
    expect(source).toMatch(/if \(frames\.length > 0\)[\s\S]*return;/)
  })
})
