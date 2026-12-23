import { describe, expect, it } from 'vitest'
import type { GameUnderstanding } from '../types/understanding.types'
import { composeIdea, oddOneOutModeFor, teacherPassage } from './understandingIdea'

const CARD: GameUnderstanding = {
  learningGoal: 'So sánh số trong phạm vi 10',
  childAction: 'Chọn dấu đúng',
  content: ['3 ... 5', '7 ... 2'],
  setting: 'Bầu trời, bóng bay',
  gameType: 'CUSTOM',
  alternativeGameTypes: [],
  unsupported: [{ need: 'Ghi âm', fallback: 'Bé nghe rồi chọn' }],
  assumptions: [],
}

describe('composeIdea', () => {
  it('ghép thẻ thành các dòng có nhãn, bỏ dòng trống', () => {
    expect(composeIdea(CARD, 'mô tả gốc')).toBe(
      'Mục tiêu: So sánh số trong phạm vi 10\nTrẻ sẽ: Chọn dấu đúng\nNội dung: 3 ... 5; 7 ... 2\nBối cảnh: Bầu trời, bóng bay\nLàm thay phần chưa hỗ trợ: Bé nghe rồi chọn',
    )
    expect(composeIdea({ ...CARD, setting: '', content: [], unsupported: [] }, 'x')).toBe('Mục tiêu: So sánh số trong phạm vi 10\nTrẻ sẽ: Chọn dấu đúng')
  })

  it('thẻ gần như trống thì dùng lại mô tả ban đầu; quá dài thì cắt ở 2000 ký tự', () => {
    const empty = { ...CARD, learningGoal: '', childAction: '', content: [], setting: '', unsupported: [] }
    expect(composeIdea(empty, '  Đếm con vật cho bé  ')).toBe('Đếm con vật cho bé')
    expect(composeIdea({ ...CARD, content: Array(20).fill('a'.repeat(100)) }, 'x')).toHaveLength(2000)
  })
})

describe('nội dung giáo viên cho sẵn', () => {
  const passage = 'Sáng nay, em đến trường sớm. Sân trường rộng và sạch.'

  it('nhận đoạn văn trong ngoặc kép hoặc sau "đoạn văn:"', () => {
    expect(teacherPassage(`Điền từ: "${passage}"`)).toBe(passage)
    expect(teacherPassage(`Đoạn văn cho sẵn: ${passage}`)).toBe(passage)
    expect(teacherPassage('Yêu cầu đoạn văn: Nói về trường lớp. Mỗi câu một chỗ trống, dễ đọc.')).toBeNull()
    expect(teacherPassage('Dùng từ "rộng" trong các câu nói về sân trường thân yêu. Viết ngắn. Không dùng từ "sạch"')).toBeNull()
    const card = { learningGoal: 'Điền từ', childAction: '', content: [], setting: '', unsupported: [] } as never
    expect(composeIdea(card, 'Điền từ', `Điền từ\n\nĐoạn văn sau: ${passage}`)).toContain(`«${passage}»`)
  })

  it('khác loại dùng hình khi là mầm non hoặc giáo viên đòi hình', () => {
    expect(oddOneOutModeFor('GRADE_2', 'Con vật khác nhóm, mỗi lựa chọn có hình')).toBe('IMAGE')
    expect(oddOneOutModeFor('KINDERGARTEN', 'Con vật khác nhóm')).toBe('IMAGE')
    for (const text of ['Tìm số khác loại, hoàn thành nhanh', 'hình tròn, hình vuông', 'không cần hình', 'tình hình thời tiết']) {
      expect(oddOneOutModeFor('GRADE_2', text)).toBe('TEXT')
    }
  })
})

import { resolveAssetUrl } from './assetResolver'

describe('composeIdea số lượng giáo viên yêu cầu', () => {
  const card = { learningGoal: 'Cộng trong phạm vi 10', childAction: 'Lật thẻ', content: [], setting: '', unsupported: [] } as unknown as Parameters<typeof composeIdea>[0]
  it('giữ tổng số cặp, bỏ số mỗi màn', () => {
    expect(composeIdea(card, 'Tạo đúng 6 cặp')).toContain('Số lượng: 6 cặp')
    expect(composeIdea(card, 'mỗi màn 4 cặp')).not.toContain('Số lượng')
    expect(composeIdea(card, '4 cặp mỗi màn')).not.toContain('Số lượng')
    expect(composeIdea(card, 'tạo 6 cặp\n\nthôi 4 cặp')).toContain('Số lượng: 4 cặp')
  })
})

describe('ô màu', () => {
  it('không chen vào việc khớp hình theo chữ', () => {
    for (const text of ['con mèo màu đen', 'ô tô màu xanh dương', 'quả bóng màu vàng']) {
      expect(resolveAssetUrl(text) ?? '').not.toContain('/assets/shapes/circle-')
    }
  })
})

describe('composeIdea giữ lời dặn của giáo viên', () => {
  const card = { learningGoal: 'Ôn luật giao thông', childAction: '', content: [], setting: '', gameType: 'QUIZ' as const, alternativeGameTypes: [], unsupported: [], assumptions: [] }

  it('không dùng hình và giải thích sau mỗi câu đi sang bước sinh game', () => {
    const idea = composeIdea(card, 'đúng sai giao thông, không dùng hình, giải thích sau mỗi câu')
    expect(idea).toContain('Không dùng hình ảnh.')
    expect(idea).toContain('Giải thích ngắn sau mỗi câu.')
    expect(composeIdea(card, 'đừng dùng hình tròn')).not.toContain('Không dùng hình ảnh.')
  })
})
