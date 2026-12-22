import { describe, expect, it } from 'vitest'
import { everyoneDone } from './everyoneDone'

const player = (status: string) => ({ participantId: status, nickname: null, status, score: 0, answeredCount: 0, teamId: null })

describe('everyoneDone', () => {
  it('chỉ đúng khi phòng đang chơi, có người và ai cũng đã nộp xong', () => {
    expect(everyoneDone({ status: 'ACTIVE', participants: [player('COMPLETED')] })).toBe(true)
    expect(everyoneDone({ status: 'ACTIVE', participants: [] })).toBe(false)
    expect(everyoneDone({ status: 'ACTIVE', participants: [player('COMPLETED'), player('PLAYING')] })).toBe(false)
    expect(everyoneDone({ status: 'WAITING', participants: [player('COMPLETED')] })).toBe(false)
  })
})
