import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPreviewSample } from '../../create/previewSamples'
import PreviewScene from './PreviewScene'

const speak = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  speak.mockClear()
  vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() })
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function renderAudioMatch(silent: boolean) {
  const question = getPreviewSample('AUDIO_VISUAL_MATCH', 'MATH')!.question
  render(<PreviewScene gameType="AUDIO_VISUAL_MATCH" question={question} title="Mẫu" index={0} total={1}
    gradeLevel="GRADE_1" subject="MATH" silent={silent} />)
}

describe('PreviewScene silent', () => {
  it('xem thử thường vẫn tự đọc câu hỏi Nghe và chọn hình', () => {
    renderAudioMatch(false)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(speak).toHaveBeenCalled()
  })

  it('ví dụ minh họa ở bước chọn kiểu chơi không tự đọc "Con mèo"', () => {
    renderAudioMatch(true)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(speak).not.toHaveBeenCalled()
  })
})
