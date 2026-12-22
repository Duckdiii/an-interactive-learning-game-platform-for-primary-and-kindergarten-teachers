import { afterEach, describe, expect, it, vi } from 'vitest'
import { optionsSpeechText, speakText, stopSpeech, textOptionsOf } from './optionSpeech'

afterEach(() => vi.unstubAllGlobals())

describe('textOptionsOf', () => {
  it('lấy chữ của các lựa chọn, bỏ lựa chọn rỗng hoặc không phải chữ', () => {
    expect(textOptionsOf({ options: [{ id: 'a', text: '3' }, { id: 'b', text: ' ' }, { id: 'c', text: '5' }, { id: 'd' }] })).toEqual(['3', '5'])
  })

  it('câu không có lựa chọn chữ (hoặc null) thì rỗng', () => {
    expect(textOptionsOf({ options: ['x'] })).toEqual([])
    expect(textOptionsOf({})).toEqual([])
    expect(textOptionsOf(null)).toEqual([])
  })
})

describe('optionsSpeechText', () => {
  it('đánh số từng đáp án theo tiếng Việt hoặc tiếng Anh', () => {
    expect(optionsSpeechText(['3', '4'], false)).toBe('Một: 3. Hai: 4.')
    expect(optionsSpeechText(['cat', 'dog'], true)).toBe('One: cat. Two: dog.')
  })

  it('quá 6 lựa chọn thì đọc số thường', () => {
    expect(optionsSpeechText(['a', 'b', 'c', 'd', 'e', 'f', 'g'], false)).toContain('Sáu: f. 7: g.')
  })
})

describe('speakText / stopSpeech', () => {
  it('đọc bằng speechSynthesis với đúng ngôn ngữ, huỷ lượt đọc cũ trước', () => {
    const speak = vi.fn()
    const cancel = vi.fn()
    class Utterance {
      lang = ''
      text: string
      constructor(text: string) { this.text = text }
    }
    vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices: () => [{ lang: 'en-US' }, { lang: 'vi-VN' }] })
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)

    speakText('Một: 3.', 'vi-VN')

    expect(cancel).toHaveBeenCalled()
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'Một: 3.', lang: 'vi-VN', voice: { lang: 'vi-VN' } }))
    stopSpeech()
    expect(cancel).toHaveBeenCalledTimes(2)
  })

  it('giọng tiếng Anh được đọc chậm lại', () => {
    const speak = vi.fn()
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [{ lang: 'en-US' }] })
    vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text } })
    speakText('Option 1: cat.', 'en-US')
    expect(speak.mock.calls[0][0].rate).toBe(0.85)
  })

  it('không dùng giọng mặc định tiếng Anh khi thiếu giọng Việt', () => {
    const speak = vi.fn()
    vi.stubGlobal('speechSynthesis', { speak, getVoices: () => [{ lang: 'en-US' }] })
    vi.stubGlobal('SpeechSynthesisUtterance', class {})
    expect(speakText('Số hai.', 'vi-VN')).toBe(false)
    expect(speak).not.toHaveBeenCalled()
  })

  it('trình duyệt không hỗ trợ hoặc chữ rỗng thì im lặng, không lỗi', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    expect(() => { speakText('abc', 'vi-VN'); stopSpeech() }).not.toThrow()
  })
})
