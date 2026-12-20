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
  Subject,
  VisualClozeQuestion,
  WordScrambleQuestion,
} from '../../types/game-dsl.types'

// Câu mẫu minh họa cách chơi cho đủ 10/10 kiểu chơi chuẩn, chia theo 3 môn (Toán · Tiếng Việt · Tiếng Anh)
// để nội dung ví dụ đồng điệu với môn học giáo viên đang chọn.
// Mọi hình ảnh đều lấy từ tài nguyên nội bộ (`public/assets/`): tải tức thì, không gọi API ngoài.
const base = { timeLimitSeconds: 30, points: 10 }

export interface PreviewSampleEntry<Q extends QuestionDsl = QuestionDsl> {
  title: string
  howToPlay: string
  question: Q
}

type SamplePack = Readonly<Record<GameType, PreviewSampleEntry>>

const HOW_TO_PLAY: Readonly<Record<GameType, string>> = {
  QUIZ: 'Bé đọc câu hỏi và chạm vào một đáp án đúng.',
  AUDIO_VISUAL_MATCH: 'Bé nghe từ đọc rồi chạm vào bức hình khớp với từ đó.',
  ODD_ONE_OUT: 'Bé quan sát các vật và chọn vật không cùng nhóm với số còn lại.',
  SPOT_THE_TARGET: 'Bé quan sát bức tranh rồi chạm trực tiếp vào đúng vật cần tìm.',
  WORD_SCRAMBLE: 'Bé chạm lần lượt các ô chữ cái bị xáo trộn để ghép thành từ đúng.',
  MATCHING: 'Bé chọn một ô bên trái rồi nối với ô tương ứng ở bên phải.',
  MEMORY_CARD: 'Bé lật hai thẻ úp bất kỳ để tìm các cặp hình giống nhau.',
  DRAG_DROP: 'Bé kéo từng vật ở trên rồi thả vào đúng nhóm phân loại bên dưới.',
  ORDERING: 'Bé sắp xếp các thẻ theo đúng trình tự từ đầu đến cuối.',
  VISUAL_CLOZE: 'Bé quan sát tranh minh họa và chọn đáp án đúng điền vào chỗ trống.',
}

const MATH_SAMPLES: SamplePack = {
  QUIZ: {
    title: 'Trắc nghiệm mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.QUIZ,
    question: {
      ...base,
      id: 'sample-math-quiz',
      imageUrl: '/assets/themes/farm/counting-basket-three.svg',
      questionText: 'Trong giỏ có mấy quả táo?',
      options: [
        { id: 'a', text: '2 quả' },
        { id: 'b', text: '3 quả' },
        { id: 'c', text: '4 quả' },
      ],
      correctOptionId: 'b',
      explanation: 'Đếm từng quả trong giỏ: 1, 2, 3 — có tất cả 3 quả táo.',
    } satisfies QuizQuestion,
  },
  AUDIO_VISUAL_MATCH: {
    title: 'Nghe và chọn hình mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.AUDIO_VISUAL_MATCH,
    question: {
      ...base,
      id: 'sample-math-audio-visual',
      audioText: 'Số ba',
      correct: { visualPrompt: 'Số 3', imageUrl: '/assets/numbers/number-3.svg' },
      distractors: [
        { visualPrompt: 'Số 5', imageUrl: '/assets/numbers/number-5.svg' },
        { visualPrompt: 'Số 8', imageUrl: '/assets/numbers/number-8.svg' },
      ],
      explanation: 'Đúng rồi, đây là chữ số 3!',
    } satisfies AudioVisualMatchQuestion,
  },
  ODD_ONE_OUT: {
    title: 'Tìm vật khác loại mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.ODD_ONE_OUT,
    question: {
      ...base,
      id: 'sample-math-odd-one-out',
      renderMode: 'IMAGE',
      questionText: 'Ô nào KHÔNG phải là chữ số?',
      items: [
        { id: 'a', text: 'Số 1', imageUrl: '/assets/numbers/number-1.svg' },
        { id: 'b', text: 'Số 2', imageUrl: '/assets/numbers/number-2.svg' },
        { id: 'c', text: 'Số 3', imageUrl: '/assets/numbers/number-3.svg' },
        { id: 'd', text: 'Quả táo', imageUrl: '/assets/fluent/food-apple.svg' },
      ],
      oddOneOutId: 'd',
      explanation: 'Quả táo là đồ vật để đếm, còn 1, 2 và 3 đều là chữ số.',
    } satisfies OddOneOutQuestion,
  },
  SPOT_THE_TARGET: {
    title: 'Tìm đúng vật mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.SPOT_THE_TARGET,
    question: {
      ...base,
      id: 'sample-math-spot-target',
      visualPrompt: 'Khung cảnh nông trại có ông mặt trời hình tròn ở góc trên bên phải',
      imageUrl: '/assets/themes/farm/bg-farm.svg',
      targetDescription: 'Mặt trời hình tròn',
      hitRegion: { x: 0.81, y: 0.21, radius: 0.14 },
      explanation: 'Ông mặt trời hình tròn nằm ở góc trên bên phải bức tranh.',
    } satisfies SpotTheTargetQuestion,
  },
  WORD_SCRAMBLE: {
    title: 'Sắp xếp chữ cái mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.WORD_SCRAMBLE,
    question: {
      ...base,
      id: 'sample-math-word-scramble',
      visualPrompt: 'Chữ số 5',
      imageUrl: '/assets/numbers/number-5.svg',
      correctWord: 'NĂM',
      scrambledLetters: ['Ă', 'M', 'N'],
      explanation: 'Ghép 3 chữ N - Ă - M thành cách đọc "NĂM" của số 5.',
    } satisfies WordScrambleQuestion,
  },
  MATCHING: {
    title: 'Nối cặp mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.MATCHING,
    question: {
      ...base,
      id: 'sample-math-matching',
      pairs: [
        { pairId: 'p1', left: { text: '1 + 1', imageUrl: '/assets/numbers/number-2.svg' }, right: { text: 'Bằng 2' } },
        { pairId: 'p2', left: { text: '2 + 1', imageUrl: '/assets/numbers/number-3.svg' }, right: { text: 'Bằng 3' } },
        { pairId: 'p3', left: { text: '2 + 2', imageUrl: '/assets/numbers/number-4.svg' }, right: { text: 'Bằng 4' } },
      ],
      explanation: '1 + 1 = 2, 2 + 1 = 3 và 2 + 2 = 4.',
    } satisfies MatchingQuestion,
  },
  MEMORY_CARD: {
    title: 'Lật thẻ ghi nhớ mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.MEMORY_CARD,
    question: {
      ...base,
      id: 'sample-math-memory-card',
      pairs: [
        { pairId: 'm1', content: { text: 'Số 1', imageUrl: '/assets/numbers/number-1.svg' } },
        { pairId: 'm2', content: { text: 'Số 2', imageUrl: '/assets/numbers/number-2.svg' } },
        { pairId: 'm3', content: { text: 'Số 3', imageUrl: '/assets/numbers/number-3.svg' } },
      ],
      explanation: 'Tuyệt vời! Bé đã tìm đủ cả 3 cặp chữ số.',
    } satisfies MemoryCardQuestion,
  },
  DRAG_DROP: {
    title: 'Kéo thả mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.DRAG_DROP,
    question: {
      ...base,
      id: 'sample-math-drag-drop',
      dropZones: [
        { id: 'z-small', label: 'Nhỏ hơn 5' },
        { id: 'z-large', label: 'Từ 5 trở lên' },
      ],
      items: [
        { id: 'i1', text: 'Số 2', imageUrl: '/assets/numbers/number-2.svg', targetZoneId: 'z-small' },
        { id: 'i2', text: 'Số 7', imageUrl: '/assets/numbers/number-7.svg', targetZoneId: 'z-large' },
        { id: 'i3', text: 'Số 4', imageUrl: '/assets/numbers/number-4.svg', targetZoneId: 'z-small' },
      ],
      explanation: '2 và 4 nhỏ hơn 5; 7 lớn hơn 5.',
    } satisfies DragDropQuestion,
  },
  ORDERING: {
    title: 'Sắp xếp thứ tự mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.ORDERING,
    question: {
      ...base,
      id: 'sample-math-ordering',
      steps: [
        { id: 's2', text: 'Số 2', imageUrl: '/assets/numbers/number-2.svg', correctPosition: 2 },
        { id: 's3', text: 'Số 3', imageUrl: '/assets/numbers/number-3.svg', correctPosition: 3 },
        { id: 's1', text: 'Số 1', imageUrl: '/assets/numbers/number-1.svg', correctPosition: 1 },
      ],
      explanation: 'Thứ tự tăng dần đúng là: 1 → 2 → 3.',
    } satisfies OrderingQuestion,
  },
  VISUAL_CLOZE: {
    title: 'Điền vào chỗ trống mẫu (Toán)',
    howToPlay: HOW_TO_PLAY.VISUAL_CLOZE,
    question: {
      ...base,
      id: 'sample-math-visual-cloze',
      visualPrompt: 'Giỏ có 3 quả táo đỏ',
      imageUrl: '/assets/themes/farm/counting-basket-three.svg',
      sentenceTemplate: 'Trong giỏ có tất cả ___ quả táo.',
      correctAnswer: '3',
      distractors: ['2', '5'],
      explanation: 'Đếm trong giỏ có tất cả 3 quả táo.',
    } satisfies VisualClozeQuestion,
  },
}

const VIETNAMESE_SAMPLES: SamplePack = {
  QUIZ: {
    title: 'Trắc nghiệm mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.QUIZ,
    question: {
      ...base,
      id: 'sample-vi-quiz',
      imageUrl: '/assets/fluent/animal-cat.svg',
      questionText: 'Con gì kêu "meo meo"?',
      options: [
        { id: 'a', text: 'Con mèo' },
        { id: 'b', text: 'Con chó' },
        { id: 'c', text: 'Con gà' },
      ],
      correctOptionId: 'a',
      explanation: 'Chú mèo kêu "meo meo" đấy!',
    } satisfies QuizQuestion,
  },
  AUDIO_VISUAL_MATCH: {
    title: 'Nghe và chọn hình mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.AUDIO_VISUAL_MATCH,
    question: {
      ...base,
      id: 'sample-vi-audio-visual',
      audioText: 'Con mèo',
      correct: { visualPrompt: 'Con mèo', imageUrl: '/assets/fluent/animal-cat.svg' },
      distractors: [
        { visualPrompt: 'Con chó', imageUrl: '/assets/fluent/animal-dog.svg' },
        { visualPrompt: 'Con vịt', imageUrl: '/assets/fluent/animal-duck.svg' },
      ],
      explanation: 'Đúng rồi, đây là chú mèo!',
    } satisfies AudioVisualMatchQuestion,
  },
  ODD_ONE_OUT: {
    title: 'Tìm vật khác loại mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.ODD_ONE_OUT,
    question: {
      ...base,
      id: 'sample-vi-odd-one-out',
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
    } satisfies OddOneOutQuestion,
  },
  SPOT_THE_TARGET: {
    title: 'Tìm đúng vật mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.SPOT_THE_TARGET,
    question: {
      ...base,
      id: 'sample-vi-spot-target',
      visualPrompt: 'Khung cảnh nông trại có ngôi nhà đỏ, cối xay gió và hàng rào gỗ',
      imageUrl: '/assets/themes/farm/bg-farm.svg',
      targetDescription: 'Ngôi nhà đỏ',
      hitRegion: { x: 0.77, y: 0.56, radius: 0.16 },
      explanation: 'Ngôi nhà đỏ nằm ở phía bên phải nông trại.',
    } satisfies SpotTheTargetQuestion,
  },
  WORD_SCRAMBLE: {
    title: 'Sắp xếp chữ cái mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.WORD_SCRAMBLE,
    question: {
      ...base,
      id: 'sample-vi-word-scramble',
      visualPrompt: 'Quả táo đỏ',
      imageUrl: '/assets/fluent/food-apple.svg',
      correctWord: 'TÁO',
      scrambledLetters: ['Á', 'O', 'T'],
      explanation: 'Ghép 3 chữ T - Á - O thành từ TÁO.',
    } satisfies WordScrambleQuestion,
  },
  MATCHING: {
    title: 'Nối cặp mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.MATCHING,
    question: {
      ...base,
      id: 'sample-vi-matching',
      pairs: [
        { pairId: 'p1', left: { text: 'Con mèo', imageUrl: '/assets/fluent/animal-cat.svg' }, right: { text: 'Meo meo' } },
        { pairId: 'p2', left: { text: 'Con chó', imageUrl: '/assets/fluent/animal-dog.svg' }, right: { text: 'Gâu gâu' } },
        { pairId: 'p3', left: { text: 'Con vịt', imageUrl: '/assets/fluent/animal-duck.svg' }, right: { text: 'Cạp cạp' } },
      ],
      explanation: 'Mèo kêu meo meo, chó sủa gâu gâu, vịt kêu cạp cạp.',
    } satisfies MatchingQuestion,
  },
  MEMORY_CARD: {
    title: 'Lật thẻ ghi nhớ mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.MEMORY_CARD,
    question: {
      ...base,
      id: 'sample-vi-memory-card',
      pairs: [
        { pairId: 'm1', content: { text: 'Mèo', imageUrl: '/assets/fluent/animal-cat.svg' } },
        { pairId: 'm2', content: { text: 'Táo', imageUrl: '/assets/fluent/food-apple.svg' } },
        { pairId: 'm3', content: { text: 'Vịt', imageUrl: '/assets/fluent/animal-duck.svg' } },
      ],
      explanation: 'Tuyệt vời! Bé đã tìm đủ cả 3 cặp thẻ.',
    } satisfies MemoryCardQuestion,
  },
  DRAG_DROP: {
    title: 'Kéo thả mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.DRAG_DROP,
    question: {
      ...base,
      id: 'sample-vi-drag-drop',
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
    } satisfies DragDropQuestion,
  },
  ORDERING: {
    title: 'Sắp xếp thứ tự mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.ORDERING,
    question: {
      ...base,
      id: 'sample-vi-ordering',
      steps: [
        { id: 's2', text: 'Cây non', imageUrl: '/assets/fluent/plant-seedling.svg', correctPosition: 2 },
        { id: 's3', text: 'Nở hoa', imageUrl: '/assets/fluent/plant-sunflower.svg', correctPosition: 3 },
        { id: 's1', text: 'Hạt giống', imageUrl: '/assets/fluent/food-corn.svg', correctPosition: 1 },
      ],
      explanation: 'Thứ tự đúng: Hạt giống → Cây non → Nở hoa.',
    } satisfies OrderingQuestion,
  },
  VISUAL_CLOZE: {
    title: 'Điền vào chỗ trống mẫu (Tiếng Việt)',
    howToPlay: HOW_TO_PLAY.VISUAL_CLOZE,
    question: {
      ...base,
      id: 'sample-vi-visual-cloze',
      visualPrompt: 'Chú mèo đang tắm nắng',
      imageUrl: '/assets/fluent/animal-cat.svg',
      sentenceTemplate: 'Chú ___ đang tắm nắng ngoài sân.',
      correctAnswer: 'mèo',
      distractors: ['cá', 'chim'],
      explanation: 'Chú mèo đang tắm nắng ngoài sân.',
    } satisfies VisualClozeQuestion,
  },
}

const ENGLISH_SAMPLES: SamplePack = {
  QUIZ: {
    title: 'Trắc nghiệm mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.QUIZ,
    question: {
      ...base,
      id: 'sample-en-quiz',
      imageUrl: '/assets/fluent/animal-cat.svg',
      questionText: 'What animal is this?',
      options: [
        { id: 'a', text: 'Cat' },
        { id: 'b', text: 'Dog' },
        { id: 'c', text: 'Duck' },
      ],
      correctOptionId: 'a',
      explanation: 'It is a cat!',
    } satisfies QuizQuestion,
  },
  AUDIO_VISUAL_MATCH: {
    title: 'Nghe và chọn hình mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.AUDIO_VISUAL_MATCH,
    question: {
      ...base,
      id: 'sample-en-audio-visual',
      audioText: 'Apple',
      correct: { visualPrompt: 'Apple', imageUrl: '/assets/fluent/food-apple.svg' },
      distractors: [
        { visualPrompt: 'Banana', imageUrl: '/assets/fluent/food-banana.svg' },
        { visualPrompt: 'Orange', imageUrl: '/assets/fluent/food-orange.svg' },
      ],
      explanation: 'Great job! That is an apple.',
    } satisfies AudioVisualMatchQuestion,
  },
  ODD_ONE_OUT: {
    title: 'Tìm vật khác loại mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.ODD_ONE_OUT,
    question: {
      ...base,
      id: 'sample-en-odd-one-out',
      renderMode: 'IMAGE',
      questionText: 'Which one is NOT a fruit?',
      items: [
        { id: 'a', text: 'Apple', imageUrl: '/assets/fluent/food-apple.svg' },
        { id: 'b', text: 'Banana', imageUrl: '/assets/fluent/food-banana.svg' },
        { id: 'c', text: 'Orange', imageUrl: '/assets/fluent/food-orange.svg' },
        { id: 'd', text: 'Book', imageUrl: '/assets/fluent/object-book.svg' },
      ],
      oddOneOutId: 'd',
      explanation: 'Book is a school object; apple, banana, and orange are fruits.',
    } satisfies OddOneOutQuestion,
  },
  SPOT_THE_TARGET: {
    title: 'Tìm đúng vật mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.SPOT_THE_TARGET,
    question: {
      ...base,
      id: 'sample-en-spot-target',
      visualPrompt: 'A sunny farm with a red barn on the right',
      imageUrl: '/assets/themes/farm/bg-farm.svg',
      targetDescription: 'Red barn',
      hitRegion: { x: 0.77, y: 0.56, radius: 0.16 },
      explanation: 'The red barn is on the right side of the farm.',
    } satisfies SpotTheTargetQuestion,
  },
  WORD_SCRAMBLE: {
    title: 'Sắp xếp chữ cái mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.WORD_SCRAMBLE,
    question: {
      ...base,
      id: 'sample-en-word-scramble',
      visualPrompt: 'A cute cat',
      imageUrl: '/assets/fluent/animal-cat.svg',
      correctWord: 'CAT',
      scrambledLetters: ['A', 'T', 'C'],
      explanation: 'C - A - T spells CAT.',
    } satisfies WordScrambleQuestion,
  },
  MATCHING: {
    title: 'Nối cặp mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.MATCHING,
    question: {
      ...base,
      id: 'sample-en-matching',
      pairs: [
        { pairId: 'p1', left: { text: 'Cat', imageUrl: '/assets/fluent/animal-cat.svg' }, right: { text: 'Con mèo' } },
        { pairId: 'p2', left: { text: 'Dog', imageUrl: '/assets/fluent/animal-dog.svg' }, right: { text: 'Con chó' } },
        { pairId: 'p3', left: { text: 'Duck', imageUrl: '/assets/fluent/animal-duck.svg' }, right: { text: 'Con vịt' } },
      ],
      explanation: 'Cat = Con mèo, Dog = Con chó, Duck = Con vịt.',
    } satisfies MatchingQuestion,
  },
  MEMORY_CARD: {
    title: 'Lật thẻ ghi nhớ mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.MEMORY_CARD,
    question: {
      ...base,
      id: 'sample-en-memory-card',
      pairs: [
        { pairId: 'm1', content: { text: 'Cat', imageUrl: '/assets/fluent/animal-cat.svg' } },
        { pairId: 'm2', content: { text: 'Apple', imageUrl: '/assets/fluent/food-apple.svg' } },
        { pairId: 'm3', content: { text: 'Book', imageUrl: '/assets/fluent/object-book.svg' } },
      ],
      explanation: 'Well done! You matched all 3 English cards.',
    } satisfies MemoryCardQuestion,
  },
  DRAG_DROP: {
    title: 'Kéo thả mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.DRAG_DROP,
    question: {
      ...base,
      id: 'sample-en-drag-drop',
      dropZones: [
        { id: 'z-animal', label: 'Animals' },
        { id: 'z-school', label: 'School' },
      ],
      items: [
        { id: 'i1', text: 'Cat', imageUrl: '/assets/fluent/animal-cat.svg', targetZoneId: 'z-animal' },
        { id: 'i2', text: 'Book', imageUrl: '/assets/fluent/object-book.svg', targetZoneId: 'z-school' },
        { id: 'i3', text: 'Pencil', imageUrl: '/assets/fluent/object-pencil.svg', targetZoneId: 'z-school' },
      ],
      explanation: 'Cat is an animal; Book and Pencil are school objects.',
    } satisfies DragDropQuestion,
  },
  ORDERING: {
    title: 'Sắp xếp thứ tự mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.ORDERING,
    question: {
      ...base,
      id: 'sample-en-ordering',
      steps: [
        { id: 's2', text: 'Two', imageUrl: '/assets/numbers/number-2.svg', correctPosition: 2 },
        { id: 's3', text: 'Three', imageUrl: '/assets/numbers/number-3.svg', correctPosition: 3 },
        { id: 's1', text: 'One', imageUrl: '/assets/numbers/number-1.svg', correctPosition: 1 },
      ],
      explanation: 'Correct order: One → Two → Three.',
    } satisfies OrderingQuestion,
  },
  VISUAL_CLOZE: {
    title: 'Điền vào chỗ trống mẫu (Tiếng Anh)',
    howToPlay: HOW_TO_PLAY.VISUAL_CLOZE,
    question: {
      ...base,
      id: 'sample-en-visual-cloze',
      visualPrompt: 'A red apple',
      imageUrl: '/assets/fluent/food-apple.svg',
      sentenceTemplate: 'This is a red ___.',
      correctAnswer: 'apple',
      distractors: ['book', 'cat'],
      explanation: 'This is a red apple.',
    } satisfies VisualClozeQuestion,
  },
}

const SAMPLES_BY_SUBJECT: Readonly<Record<Subject, SamplePack>> = {
  MATH: MATH_SAMPLES,
  VIETNAMESE: VIETNAMESE_SAMPLES,
  ENGLISH: ENGLISH_SAMPLES,
}

function normalizeSubject(subject?: string): Subject {
  if (subject === 'MATH' || subject === 'VIETNAMESE' || subject === 'ENGLISH') return subject
  return 'VIETNAMESE'
}

export function getPreviewSample(gameType: string, subject?: string): PreviewSampleEntry | undefined {
  const pack = SAMPLES_BY_SUBJECT[normalizeSubject(subject)]
  return (pack as Record<string, PreviewSampleEntry | undefined>)[gameType]
}
