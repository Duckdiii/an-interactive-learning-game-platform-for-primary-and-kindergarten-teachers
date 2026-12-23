import { describe, expect, it } from 'vitest'
import { speechLangFor, speechRateFor } from './speechLang'

describe('speechLangFor', () => {
  it('câu tiếng Việt trong game tiếng Anh đọc giọng Việt, câu tiếng Anh giữ giọng Anh', () => {
    expect(speechLangFor('Tiếp tục nối các bộ phận cơ thể còn lại nhé.', 'en-US')).toBe('vi-VN')
    expect(speechLangFor("Which word means 'con mèo'?", 'en-US')).toBe('en-US')
    expect(speechLangFor('hand', 'vi-VN')).toBe('vi-VN')
    expect(speechLangFor('I like café.', 'en-US')).toBe('en-US')
    expect(speechLangFor("What is 'con mèo'?", 'en-US')).toBe('en-US')
  })
})

it('đọc tiếng Anh chậm lại, tiếng Việt giữ tốc độ mặc định', () => {
  expect(speechRateFor('en-US')).toBe(0.85)
  expect(speechRateFor('vi-VN')).toBe(1)
})
