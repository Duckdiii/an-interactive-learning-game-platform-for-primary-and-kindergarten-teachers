import type { AudioVisualMatchQuestion, OrderingQuestion, VisualClozeImageQuestionDsl } from '../types/game-dsl.types'

const assets = '/assets/custom/seed-to-fruit-v1'

const stages = [
  { text: 'Hạt táo', imageUrl: `${assets}/seed.png` },
  { text: 'Hạt nảy mầm', imageUrl: `${assets}/sprout.png` },
  { text: 'Cây táo non', imageUrl: `${assets}/sapling.png` },
  { text: 'Cây táo có quả', imageUrl: `${assets}/fruit-tree.png` },
] as const

const choice = (index: 0 | 1 | 2 | 3) => ({ visualPrompt: stages[index].text, imageUrl: stages[index].imageUrl })

export const seedClozeScene = `${assets}/missing-stage.png`
export const seedClozeChoices = [choice(0), choice(2), choice(3)]
export interface SeedClozeMedia {
  sceneImageUrl: string
  optionImages: Array<{ imageUrl: string; visualPrompt: string }>
}

export function seedOrderingQuestion({ id, points, timeLimitSeconds }: OrderingQuestion, firstStep: number): OrderingQuestion {
  return {
    id, points, timeLimitSeconds,
    audioText: 'Bé xếp tranh từ lúc còn là hạt đến khi cây có quả nhé.',
    steps: stages.map((stage, index) => ({ ...stage, id: `s${firstStep + index}`, correctPosition: index + 1 })),
  }
}

export function seedListeningQuestion({ id, points, timeLimitSeconds }: AudioVisualMatchQuestion): AudioVisualMatchQuestion {
  return {
    id, points, timeLimitSeconds,
    audioText: 'Bé chạm vào hạt vừa nảy mầm.',
    correct: choice(1),
    distractors: [choice(2), choice(0)],
  }
}

export function seedClozeQuestion(
  { id, points, timeLimitSeconds }: VisualClozeImageQuestionDsl,
  { sceneImageUrl, optionImages }: SeedClozeMedia,
): VisualClozeImageQuestionDsl {
  const questionText = 'Hạt đã nảy mầm. Trước khi cây có quả, còn thiếu tranh nào?'
  return {
    id, points, timeLimitSeconds, questionText, audioText: questionText,
    sceneImageUrl, sceneWidth: 1200, sceneHeight: 560,
    blanks: [{ id: 'b1', x: 600, y: 280, correctOptionId: 'o2' }],
    options: optionImages.map((option, index) => ({ ...option, id: `o${index + 1}` })),
  }
}
