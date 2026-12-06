import type { MatchingQuestion, OrderingQuestion, QuizQuestion } from '../../types/game-dsl.types'

// Câu mẫu cố định để cô hình dung cách chơi trước khi tạo (chưa phải nội dung bài của cô). Chỉ có chữ: không tải ảnh hay
// âm thanh ngoài. shortcut: chỉ 3 kiểu có câu mẫu, kiểu khác hiện hình minh họa; thêm mẫu khi có renderer xem trước ổn định.
const base = { timeLimitSeconds: 30, points: 10 }

const quiz: QuizQuestion = {
  ...base,
  id: 'sample-quiz',
  questionText: 'Con gì kêu "meo meo"?',
  options: [
    { id: 'a', text: 'Con mèo' },
    { id: 'b', text: 'Con chó' },
    { id: 'c', text: 'Con gà' },
  ],
  correctOptionId: 'a',
}

const matching: MatchingQuestion = {
  ...base,
  id: 'sample-matching',
  pairs: [
    { pairId: 'p1', left: { text: '1' }, right: { text: 'một' } },
    { pairId: 'p2', left: { text: '2' }, right: { text: 'hai' } },
    { pairId: 'p3', left: { text: '3' }, right: { text: 'ba' } },
  ],
}

const ordering: OrderingQuestion = {
  ...base,
  id: 'sample-ordering',
  steps: [
    { id: 's2', text: 'Cây non', correctPosition: 2 },
    { id: 's3', text: 'Cây ra hoa', correctPosition: 3 },
    { id: 's1', text: 'Hạt giống', correctPosition: 1 },
  ],
}

export const PREVIEW_SAMPLES: Readonly<Record<string, QuizQuestion | MatchingQuestion | OrderingQuestion>> = {
  QUIZ: quiz,
  MATCHING: matching,
  ORDERING: ordering,
}
