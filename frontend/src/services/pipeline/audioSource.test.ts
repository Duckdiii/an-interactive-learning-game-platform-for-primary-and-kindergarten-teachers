import { describe, expect, it } from 'vitest'
import { audioSource, normalizeStoreBase } from './audioSource'

const BASE = 'https://ref.supabase.co/storage/v1/object/public/game-assets'

describe('audioSource', () => {
  it('maps system audio paths into the audio/ prefix of the environment store', () => {
    expect(audioSource('/assets/music/music-cute.ogg', BASE)).toBe(`${BASE}/audio/assets/music/music-cute.ogg`)
    expect(audioSource('/sounds/correct.wav', BASE)).toBe(`${BASE}/audio/sounds/correct.wav`)
  })

  it('keeps the local path when no store is configured', () => {
    expect(audioSource('/sounds/correct.wav', '')).toBe('/sounds/correct.wav')
  })

  it('leaves uploads, absolute urls and protocol-relative urls alone', () => {
    for (const url of ['/media/a.mp3', 'https://x.supabase.co/storage/v1/object/public/game-narration/a.mp3', '//evil.example/assets/a.mp3', 'sounds/a.wav', '/assets/../../x.mp3']) {
      expect(audioSource(url, BASE)).toBe(url)
    }
  })
})

describe('normalizeStoreBase', () => {
  it('accepts https only and drops trailing slashes', () => {
    expect(normalizeStoreBase(`${BASE}//`)).toBe(BASE)
    for (const raw of ['', undefined, 'http://ref.supabase.co/x', 'javascript:alert(1)', 'https://a b', 'https://user@ref.supabase.co/x', 'https://ref.supabase.co/x?y=1', 42]) {
      expect(normalizeStoreBase(raw)).toBe('')
    }
  })
})
