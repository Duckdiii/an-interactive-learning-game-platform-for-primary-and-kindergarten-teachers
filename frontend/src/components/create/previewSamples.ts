import type {
  AudioVisualMatchQuestion,
  DragDropQuestion,
  GameType,
  MatchingQuestion,
  MemoryCardQuestion,
  OddOneOutQuestion,
  OrderingQuestion,
  QuestionDsl,
  QuizQuestion,
  SpotTheTargetQuestion,
  VisualClozeQuestion,
  WordScrambleQuestion,
} from '../../types/game-dsl.types'

// Câu mẫu cố định cho đủ 10/10 kiểu chơi chuẩn để cô hình dung & thử ngay cách chơi trước khi tạo.
// Mọi hình ảnh đều lấy từ tài nguyên nội bộ (`public/assets/`): tải tức thì, không gọi API ngoài.
const base = { timeLimitSeconds: 30, points: 10 }

export interface PreviewSampleEntry<Q extends QuestionDsl = QuestionDsl> {
  title: string
  howToPlay: string
  question: Q
}

const quiz: PreviewSampleEntry<QuizQuestion> = {
  title: 'Trắc nghiệm mẫu',
  howToPlay: 'Bé đọc câu hỏi và chạm vào một đáp án đúng.',
  question: {
    ...base,
    id: 'sample-quiz',
    imageUrl: '/assets/fluent/animal-cat.svg',
    questionText: 'Con gì kêu "meo meo"?',
    options: [
      { id: 'a', text: 'Con mèo' },
      { id: 'b', text: 'Con chó' },
      { id: 'c', text: 'Con gà' },
    ],
    correctOptionId: 'a',
    explanation: 'Chú mèo kêu "meo meo" đấy!',
  },
}

const audioVisualMatch: PreviewSampleEntry<AudioVisualMatchQuestion> = {
  title: 'Nghe và chọn hình mẫu',
  howToPlay: 'Bé nghe từ đọc rồi chạm vào bức hình khớp với từ đó.',
  question: {
    ...base,
    id: 'sample-audio-visual',
    audioText: 'Con mèo',
    correct: { visualPrompt: 'Con mèo', imageUrl: '/assets/fluent/animal-cat.svg' },
    distractors: [
      { visualPrompt: 'Con chó', imageUrl: '/assets/fluent/animal-dog.svg' },
      { visualPrompt: 'Con vịt', imageUrl: '/assets/fluent/animal-duck.svg' },
    ],
    explanation: 'Đúng rồi, đây là chú mèo!',
  },
}

const oddOneOut: PreviewSampleEntry<OddOneOutQuestion> = {
  title: 'Tìm vật khác loại mẫu',
  howToPlay: 'Bé quan sát các vật và chọn vật không cùng nhóm với số còn lại.',
  question: {
    ...base,
    id: 'sample-odd-one-out',
    renderMode: 'IMAGE',
    questionText: 'Vật nào KHÔNG phải là trái cây?',
    items: [
      { id: 'a', text: 'Quả táo', imageUrl: '/assets/fluent/food-apple.svg' },
      { id: 'b', text: 'Quả chuối', imageUrl: '/assets/fluent/food-banana.svg' },
      { id: 'c', text: 'Quả dâu', imageUrl: '/assets/fluent/food-strawberry.svg' },
      { id: 'd', text: 'Quả bóng', imageUrl: '/assets/fluent/object-soccer.svg' },
    ],
    oddOneOutId: 'd',
    explanation: 'Quả bóng là đồ chơi, còn táo, chuối và dâu là trái cây.',
  },
}

const spotTheTarget: PreviewSampleEntry<SpotTheTargetQuestion> = {
  title: 'Tìm đúng vật mẫu',
  howToPlay: 'Bé quan sát bức tranh rồi chạm trực tiếp vào đúng vật cần tìm.',
  question: {
    ...base,
    id: 'sample-spot-target',
    visualPrompt: 'Khung cảnh nông trại có ngôi nhà đỏ, cối xay gió và hàng rào gỗ',
    imageUrl: '/assets/themes/farm/bg-farm.svg',
    targetDescription: 'Ngôi nhà đỏ',
    hitRegion: { x: 0.77, y: 0.56, radius: 0.16 },
    explanation: 'Ngôi nhà đỏ nằm ở phía bên phải nông trại.',
  },
}

const wordScramble: PreviewSampleEntry<WordScrambleQuestion> = {
  title: 'Sắp xếp chữ cái mẫu',
  howToPlay: 'Bé chạm lần lượt các ô chữ cái bị xáo trộn để ghép thành từ đúng.',
  question: {
    ...base,
    id: 'sample-word-scramble',
    visualPrompt: 'Quả táo đỏ',
    imageUrl: '/assets/fluent/food-apple.svg',
    correctWord: 'TÁO',
    scrambledLetters: ['Á', 'O', 'T'],
    explanation: 'Ghép 3 chữ T - Á - O thành từ TÁO.',
  },
}

const matching: PreviewSampleEntry<MatchingQuestion> = {
  title: 'Nối cặp mẫu',
  howToPlay: 'Bé chọn một ô bên trái rồi nối với ô tương ứng ở bên phải.',
  question: {
    ...base,
    id: 'sample-matching',
    pairs: [
      { pairId: 'p1', left: { text: 'Con mèo', imageUrl: '/assets/fluent/animal-cat.svg' }, right: { text: 'Meo meo' } },
      { pairId: 'p2', left: { text: 'Con chó', imageUrl: '/assets/fluent/animal-dog.svg' }, right: { text: 'Gâu gâu' } },
      { pairId: 'p3', left: { text: 'Con vịt', imageUrl: '/assets/fluent/animal-duck.svg' }, right: { text: 'Cạp cạp' } },
    ],
    explanation: 'Mèo kêu meo meo, chó sủa gâu gâu, vịt kêu cạp cạp.',
  },
}

const memoryCard: PreviewSampleEntry<MemoryCardQuestion> = {
  title: 'Lật thẻ ghi nhớ mẫu',
  howToPlay: 'Bé lật hai thẻ úp bất kỳ để tìm các cặp hình giống nhau.',
  question: {
    ...base,
    id: 'sample-memory-card',
    pairs: [
      { pairId: 'm1', content: { text: 'Mèo', imageUrl: '/assets/fluent/animal-cat.svg' } },
      { pairId: 'm2', content: { text: 'Táo', imageUrl: '/assets/fluent/food-apple.svg' } },
      { pairId: 'm3', content: { text: 'Vịt', imageUrl: '/assets/fluent/animal-duck.svg' } },
    ],
    explanation: 'Tuyệt vời! Bé đã tìm đủ cả 3 cặp thẻ.',
  },
}

const dragDrop: PreviewSampleEntry<DragDropQuestion> = {
  title: 'Kéo thả mẫu',
  howToPlay: 'Bé kéo từng vật ở trên rồi thả vào đúng nhóm phân loại bên dưới.',
  question: {
    ...base,
    id: 'sample-drag-drop',
    dropZones: [
      { id: 'z-animal', label: 'Con vật' },
      { id: 'z-fruit', label: 'Trái cây' },
    ],
    items: [
      { id: 'i1', text: 'Mèo', imageUrl: '/assets/fluent/animal-cat.svg', targetZoneId: 'z-animal' },
      { id: 'i2', text: 'Táo', imageUrl: '/assets/fluent/food-apple.svg', targetZoneId: 'z-fruit' },
      { id: 'i3', text: 'Vịt', imageUrl: '/assets/fluent/animal-duck.svg', targetZoneId: 'z-animal' },
    ],
    explanation: 'Mèo và vịt là con vật, còn táo là trái cây.',
  },
}

const ordering: PreviewSampleEntry<OrderingQuestion> = {
  title: 'Sắp xếp thứ tự mẫu',
  howToPlay: 'Bé sắp xếp các thẻ bước theo đúng trình tự từ đầu đến cuối.',
  question: {
    ...base,
    id: 'sample-ordering',
    steps: [
      { id: 's2', text: 'Cây non', imageUrl: '/assets/fluent/plant-seedling.svg', correctPosition: 2 },
      { id: 's3', text: 'Nở hoa', imageUrl: '/assets/fluent/plant-sunflower.svg', correctPosition: 3 },
      { id: 's1', text: 'Hạt giống', imageUrl: '/assets/fluent/food-corn.svg', correctPosition: 1 },
    ],
    explanation: 'Thứ tự đúng: Hạt giống → Cây non → Nở hoa.',
  },
}

const visualCloze: PreviewSampleEntry<VisualClozeQuestion> = {
  title: 'Điền vào chỗ trống mẫu',
  howToPlay: 'Bé quan sát tranh minh họa và chọn từ đúng điền vào chỗ trống.',
  question: {
    ...base,
    id: 'sample-visual-cloze',
    visualPrompt: 'Chú mèo đang tắm nắng',
    imageUrl: '/assets/fluent/animal-cat.svg',
    sentenceTemplate: 'Chú ___ đang tắm nắng ngoài sân.',
    correctAnswer: 'mèo',
    distractors: ['cá', 'chim'],
    explanation: 'Chú mèo đang tắm nắng ngoài sân.',
  },
}

const PREVIEW_SAMPLES: Readonly<Record<GameType, PreviewSampleEntry>> = {
  QUIZ: quiz,
  AUDIO_VISUAL_MATCH: audioVisualMatch,
  ODD_ONE_OUT: oddOneOut,
  SPOT_THE_TARGET: spotTheTarget,
  WORD_SCRAMBLE: wordScramble,
  MATCHING: matching,
  MEMORY_CARD: memoryCard,
  DRAG_DROP: dragDrop,
  ORDERING: ordering,
  VISUAL_CLOZE: visualCloze,
}

export function getPreviewSample(gameType: string): PreviewSampleEntry | undefined {
  return (PREVIEW_SAMPLES as Record<string, PreviewSampleEntry | undefined>)[gameType]
}
