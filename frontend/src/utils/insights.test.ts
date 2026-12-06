import { describe, expect, it } from 'vitest'
import type { QuestionInsight } from '../services/home'
import {
  filterToSessionType,
  formatDecimalVi,
  joinOrdersVi,
  parseDateParam,
  parseResultsFilter,
  resultsLink,
  reviewQuestions,
  stationTone,
  toPercent,
} from './insights'

const question = (order: number, correctRate: number, needsReview: boolean): QuestionInsight => ({
  questionId: `q${order}`,
  order,
  text: `Câu ${order}`,
  answeredCount: 20,
  correctRate,
  avgAttempts: 1,
  needsReview,
  commonWrong: [],
})

describe('reviewQuestions', () => {
  it('chỉ lấy câu needsReview, yếu nhất trước', () => {
    const picked = reviewQuestions([question(1, 0.3, false), question(2, 0.55, true), question(3, 0.41, true)])

    expect(picked.map(({ order }) => order)).toEqual([3, 2])
  })

  it('hòa thì câu đứng trước lên trước; không có câu nào cần ôn thì rỗng', () => {
    expect(reviewQuestions([question(2, 0.4, true), question(1, 0.4, true)]).map(({ order }) => order)).toEqual([1, 2])
    expect(reviewQuestions([question(1, 0.9, false)])).toEqual([])
  })
})

describe('stationTone và joinOrdersVi', () => {
  it('cần ôn theo Backend, còn lại từ 70% (đã làm tròn) là tốt', () => {
    expect(stationTone(question(1, 0.3, true))).toBe('review')
    expect(stationTone(question(1, 0.3, false))).toBe('fair')
    expect(stationTone(question(1, 0.695, false))).toBe('good')
    expect(stationTone(question(1, 0.694, false))).toBe('fair')
  })

  it('ghép số trạm bằng dấu phẩy và "và"', () => {
    expect(joinOrdersVi([])).toBe('')
    expect(joinOrdersVi([3])).toBe('3')
    expect(joinOrdersVi([3, 6])).toBe('3 và 6')
    expect(joinOrdersVi([2, 3, 6])).toBe('2, 3 và 6')
  })
})

describe('định dạng và ánh xạ', () => {
  it('số thập phân dùng dấu phẩy, % làm tròn', () => {
    expect(formatDecimalVi(1.6)).toBe('1,6')
    expect(formatDecimalVi(2)).toBe('2,0')
    expect(toPercent(0.408)).toBe(41)
    expect(toPercent(0.725)).toBe(73)
    // Số liệu lỗi từ máy chủ bị chặn trong 0..100.
    expect(toPercent(-0.2)).toBe(0)
    expect(toPercent(1.4)).toBe(100)
  })

  it('chip lọc <-> sessionType; giá trị lạ trên URL coi là Tất cả', () => {
    expect(parseResultsFilter('TEAM')).toBe('TEAM')
    expect(parseResultsFilter('SELF')).toBe('SELF')
    expect(parseResultsFilter('SOLO')).toBe('SOLO')
    expect(parseResultsFilter(null)).toBe('ALL')
    expect(filterToSessionType('ALL')).toBeUndefined()
    expect(filterToSessionType('TEAM')).toBe('TEAM')
  })

  it('liên kết kết quả mã hóa gameId', () => {
    expect(resultsLink('a/b')).toBe('/results?gameId=a%2Fb')
  })
})

describe('parseDateParam', () => {
  it('nhận ngày có thật dạng YYYY-MM-DD, kể cả 29/2 năm nhuận', () => {
    expect(parseDateParam('2026-11-22')).toBe('2026-11-22')
    expect(parseDateParam('2028-02-29')).toBe('2028-02-29')
  })

  it('bỏ qua ngày không có thật hoặc sai dạng (không để Date.parse tự cuộn ngày)', () => {
    expect(parseDateParam(null)).toBeUndefined()
    expect(parseDateParam('2026-02-31')).toBeUndefined()
    expect(parseDateParam('2027-02-29')).toBeUndefined()
    expect(parseDateParam('2026-13-45')).toBeUndefined()
    expect(parseDateParam('22/11/2026')).toBeUndefined()
    expect(parseDateParam('hom-qua')).toBeUndefined()
  })
})
