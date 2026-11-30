import { afterEach, describe, expect, it, vi } from 'vitest'
import { newId } from './id'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

afterEach(() => vi.unstubAllGlobals())

describe('newId', () => {
  it('returns a v4 UUID in a secure context', () => {
    expect(newId()).toMatch(UUID_V4)
  })

  it('generates unique ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => newId()))
    expect(ids.size).toBe(200)
  })

  it('falls back to getRandomValues when randomUUID is absent', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        bytes.fill(7)
        return bytes
      },
    })
    expect(newId()).toBe('07070707-0707-4707-8707-070707070707')
  })

  it('falls back to Math.random when crypto is absent', () => {
    vi.stubGlobal('crypto', undefined)
    expect(newId()).toMatch(UUID_V4)
  })
})
