import { describe, it, expect, beforeAll } from 'vitest'
import reducer, { setState } from './connectionSlice'

beforeAll(() => {
  // minimal stub so imports are safe if thunks run in future tests
  ;(globalThis as any).window = (globalThis as any).window ?? {}
  ;(globalThis as any).window.messenger = (globalThis as any).window.messenger ?? { getConnectionState: async () => 'offline' }
})

describe('connectionSlice', () => {
  it('should set connection state', () => {
    const s1 = reducer(undefined, setState('reconnecting'))
    expect(s1.state).toBe('reconnecting')
    const s2 = reducer(s1, setState('connected'))
    expect(s2.state).toBe('connected')
  })
})
