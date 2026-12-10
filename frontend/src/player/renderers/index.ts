import type { ComponentType } from 'react'
import type { GameType, Subject } from '../../types/game-dsl.types'
import type { AnswerPayload, AnswerResult, StudentQuestionByType } from '../../types/game-student.types'
import type { UiProfile } from '../profile/types'
import AudioVisualMatchPlayable from './AudioVisualMatchPlayable'
import DragDropPlayable from './DragDropPlayable'
import MatchingPlayable from './MatchingPlayable'
import MemoryCardPlayable from './MemoryCardPlayable'
import OddOneOutPlayable from './OddOneOutPlayable'
import OrderingPlayable from './OrderingPlayable'
import QuizPlayable from './QuizPlayable'
import SpotTheTargetPlayable from './SpotTheTargetPlayable'
import type { PlayableRenderer } from './types'
import VisualClozePlayable from './VisualClozePlayable'
import WordScramblePlayable from './WordScramblePlayable'

export type { PlayableRenderer, PlayableRendererProps } from './types'

/** Dạng đã xóa kiểu theo loại game, để khung dùng chung cho mọi loại; đúng loại được bảo đảm lúc đăng ký (xem `define`). */
export type AnyPlayableRenderer = ComponentType<{
  question: StudentQuestionByType[GameType]
  profile: UiProfile
  subject?: Subject
  onSubmit: (answer: AnswerPayload) => Promise<AnswerResult>
  playAudio?: () => void
  answerDisabled?: boolean
}>

// Điểm xóa kiểu duy nhất: mỗi renderer được ràng buộc đúng với loại game của nó khi đăng ký.
const define = <T extends GameType>(renderer: PlayableRenderer<T>) => renderer as unknown as AnyPlayableRenderer

// Đầy đủ 10/10 cơ chế game tương tác dành cho mầm non & K-5
const RENDERERS: ReadonlyMap<GameType, AnyPlayableRenderer> = new Map([
  ['QUIZ', define<'QUIZ'>(QuizPlayable)],
  ['AUDIO_VISUAL_MATCH', define<'AUDIO_VISUAL_MATCH'>(AudioVisualMatchPlayable)],
  ['ODD_ONE_OUT', define<'ODD_ONE_OUT'>(OddOneOutPlayable)],
  ['MATCHING', define<'MATCHING'>(MatchingPlayable)],
  ['MEMORY_CARD', define<'MEMORY_CARD'>(MemoryCardPlayable)],
  ['VISUAL_CLOZE', define<'VISUAL_CLOZE'>(VisualClozePlayable)],
  ['DRAG_DROP', define<'DRAG_DROP'>(DragDropPlayable)],
  ['WORD_SCRAMBLE', define<'WORD_SCRAMBLE'>(WordScramblePlayable)],
  ['ORDERING', define<'ORDERING'>(OrderingPlayable)],
  ['SPOT_THE_TARGET', define<'SPOT_THE_TARGET'>(SpotTheTargetPlayable)],
])

export const getPlayableRenderer = (gameType: GameType) => RENDERERS.get(gameType)

/** Registry name used by the student self-practice flow. */
export const getSelfPracticeRenderer = getPlayableRenderer

/** Hướng chơi mặc định trên điện thoại, cũng dùng khi giáo viên chọn xem trước điện thoại. */
export const PLAYABLE_ORIENTATION: Readonly<Record<GameType, 'any' | 'landscape'>> = {
  QUIZ: 'landscape',
  AUDIO_VISUAL_MATCH: 'landscape',
  ODD_ONE_OUT: 'landscape',
  SPOT_THE_TARGET: 'landscape',
  VISUAL_CLOZE: 'landscape',
  WORD_SCRAMBLE: 'landscape',
  MATCHING: 'landscape',
  MEMORY_CARD: 'landscape',
  DRAG_DROP: 'landscape',
  ORDERING: 'landscape',
}
