import { describe, expect, it, vi } from 'vitest'
import { musicUrlForTheme } from './backgroundMusic'

vi.unmock('./backgroundMusic') // test-setup giả lập cả module


describe('musicUrlForTheme', () => {
  it('bản giáo viên chọn thắng nhạc theo nền; không chọn thì theo nền', () => {
    expect(musicUrlForTheme('space', 'music.energetic')).toContain('music-energetic')
    expect(musicUrlForTheme('space', null)).toContain('music-calm')
  })
})
