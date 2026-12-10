import type { DragDropQuestion, OrderingQuestion, QuizQuestion } from '../types/game-dsl.types'

export const schoolbagAssets = '/assets/custom/schoolbag-v1/'
export const schoolbagDragScene = `${schoolbagAssets}empty-bag.png`
export const schoolbagQuizScene = `${schoolbagAssets}part-bag.png`

const supplies = [
  { text: 'Vở', file: 'notebook', forClass: true },
  { text: 'Gấu bông', file: 'bear', forClass: false },
  { text: 'Bút chì', file: 'pencil', forClass: true },
  { text: 'Muỗng', file: 'spoon', forClass: false },
  { text: 'Thước kẻ', file: 'ruler', forClass: true },
]
const supplyImage = (file: string) => `${schoolbagAssets}${file}.png`

export function schoolbagChoiceImage(text: string) {
  const supply = supplies.find((entry) => entry.text.toLowerCase() === text.trim().normalize().toLowerCase())
  return supply && supplyImage(supply.file)
}

export function schoolbagOrderingQuestion(
  { id, points, timeLimitSeconds }: OrderingQuestion, first: number,
): OrderingQuestion {
  return {
    id, points, timeLimitSeconds,
    audioText: 'Bé xếp tranh theo thứ tự soạn cặp đi học nhé.',
    steps: [
      { text: 'Xem danh sách', file: 'step-a.png' },
      { text: 'Chọn đồ', file: 'step-b.png' },
      { text: 'Xếp vào cặp', file: 'step-c.png' },
    ].map(({ text, file }, index) => ({
      id: `s${first + index}`, text, imageUrl: schoolbagAssets + file, correctPosition: index + 1,
    })),
  }
}

export function schoolbagDragQuestion(
  { id, points, timeLimitSeconds }: DragDropQuestion, firstItem: number, firstZone: number,
): DragDropQuestion {
  const bag = `z${firstZone}`
  const table = `z${firstZone + 1}`
  return {
    id, points, timeLimitSeconds, imageUrl: schoolbagDragScene,
    audioText: 'Đưa vở, bút chì và thước kẻ vào cặp. Đồ còn lại để trên bàn nhé.',
    dropZones: [{ id: bag, label: 'Cặp sách' }, { id: table, label: 'Trên bàn' }],
    items: supplies.map(({ text, file, forClass }, index) => ({
      id: `i${firstItem + index}`, text, imageUrl: supplyImage(file), targetZoneId: forClass ? bag : table,
    })),
  }
}

export function schoolbagQuizQuestion({ id, points, timeLimitSeconds }: QuizQuestion): QuizQuestion {
  const questionText = 'Cặp đã có vở và bút chì. Còn thiếu đồ dùng nào theo danh sách?'
  return {
    id, points, timeLimitSeconds, imageUrl: schoolbagQuizScene, questionText, audioText: questionText,
    options: [
      { id: 'a', text: 'Gấu bông' },
      { id: 'b', text: 'Thước kẻ' },
      { id: 'c', text: 'Muỗng' },
    ],
    correctOptionId: 'b',
  }
}
