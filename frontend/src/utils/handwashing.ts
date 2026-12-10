import type { AudioVisualMatchQuestion, OrderingQuestion, VisualClozeImageQuestionDsl } from '../types/game-dsl.types'
import type { SeedClozeMedia } from './seedToFruit'

export const handwashingAssets = '/assets/custom/handwashing-v1/'
export const handwashingListeningAudio = handwashingAssets + 'listen.wav'

const stages = [
  { text: 'Làm ướt tay', file: 'wet.png' },
  { text: 'Lấy xà phòng', file: 'soap.png' },
  { text: 'Chà tay', file: 'scrub.png' },
  { text: 'Xả sạch bọt', file: 'rinse.png' },
  { text: 'Lau khô tay', file: 'dry.png' },
] as const

const choice = ({ text, file }: (typeof stages)[number]) => ({
  visualPrompt: text,
  imageUrl: handwashingAssets + file,
})

export const handwashingClozeMedia: SeedClozeMedia = {
  sceneImageUrl: handwashingAssets + 'missing-step.png',
  optionImages: [choice(stages[1]), choice(stages[3]), choice(stages[0])],
}

export function handwashingOrderingQuestion(
  { id, points, timeLimitSeconds }: OrderingQuestion, first: number,
): OrderingQuestion {
  return {
    id, points, timeLimitSeconds,
    audioText: 'Sắp đến giờ ăn rồi. Bé xếp các tranh theo thứ tự rửa tay nhé!',
    steps: stages.map(({ text, file }, index) => ({
      id: `s${first + index}`, text, imageUrl: handwashingAssets + file, correctPosition: index + 1,
    })),
  }
}

export function handwashingListeningQuestion(
  { id, points, timeLimitSeconds }: AudioVisualMatchQuestion,
): AudioVisualMatchQuestion {
  return {
    id, points, timeLimitSeconds,
    audioText: 'Bé chọn tranh bạn nhỏ đang chà kẽ ngón tay.',
    audioUrl: handwashingListeningAudio,
    correct: choice(stages[2]),
    distractors: [choice(stages[3]), choice(stages[1])],
  }
}

export function handwashingClozeQuestion(
  { id, points, timeLimitSeconds }: VisualClozeImageQuestionDsl,
  { sceneImageUrl, optionImages }: SeedClozeMedia,
): VisualClozeImageQuestionDsl {
  const questionText = 'Tay còn bọt. Bé làm gì trước khi lau khô?'
  return {
    id, points, timeLimitSeconds, questionText, audioText: questionText,
    sceneImageUrl, sceneWidth: 1200, sceneHeight: 560,
    blanks: [{ id: 'b1', x: 600, y: 280, correctOptionId: 'o2' }],
    options: optionImages.map((option, index) => ({ ...option, id: `o${index + 1}` })),
  }
}
