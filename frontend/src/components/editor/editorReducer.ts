import type { GameDsl, GamePresentation, QuestionDsl } from '../../types/game-dsl.types'
import { deepEqual, trimContent } from '../../utils/gameContent'
import { applyGameDefault } from '../../utils/gameDefaults'
import type { DefaultField } from '../../utils/gameDefaults'

// Trạng thái của một phiên soạn thảo: `baseline` là bản đã lưu gần nhất (hoặc bản vừa mở từ máy chủ), `draft` là bản đang
// sửa. "Chưa lưu" được SUY RA từ việc hai bản khác nhau, nên sửa rồi gõ lại như cũ thì hết "chưa lưu". Hàm thuần để test.

// Câu cũ trước khi AI làm lại (`previous`) và câu AI vừa đưa vào (`applied`), để "Hoàn tác". CHỈ nằm trong bộ nhớ của phiên soạn: không thuộc `draft` nên
// không bao giờ vào bản sao lưu localStorage hay bản gửi lên máy chủ.
export interface RegenerateUndo {
  previous: QuestionDsl
  applied: QuestionDsl
  previousManual: boolean
}

export interface EditorState {
  manualSave: ReadonlySet<string> | null
  baseline: GameDsl
  draft: GameDsl
  // Theo mã thẻ câu. Một mục biến mất khi giáo viên sửa tiếp CHÍNH câu đó, khi câu đó ĐÃ ĐƯỢC LƯU thành công, hoặc khi khôi phục bản sao lưu.
  // (Bấm Lưu mà lưu lỗi thì chưa mất: bản nháp vẫn chứa câu AI và chưa lưu.)
  undo: Readonly<Record<string, RegenerateUndo>>
  // Bản nháp trước khi áp game AI sửa qua chat (`previous`) và game vừa áp (`applied`): "Hoàn tác" một bước, chỉ khi giáo viên chưa sửa gì thêm.
  chatUndo: { previous: GameDsl; applied: GameDsl } | null
}

export type EditorAction =
  | { type: 'setTitle'; title: string }
  | { type: 'setTopic'; topic: string }
  | { type: 'setTimerEnabled'; enabled: boolean }
  // Đổi một phần cách trình bày (thế giới, vật mang đáp án, bố cục); undefined thì bỏ phần đó để frontend tự chọn.
  | { type: 'setPresentation'; presentation: GamePresentation }
  // Áp một bản vá (hàm thuần trong `forms/*Editing`) lên câu HIỆN HÀNH ở vị trí `index`. Bản vá chạy trên trạng thái mới nhất nên
  // một lần kiểm tra từ ngữ về muộn không ghi đè các sửa đổi khác; `questionId` phải còn khớp (đã đổi câu/khôi phục thì bỏ qua).
  | { type: 'updateQuestion'; index: number; questionId: string; update: (question: QuestionDsl) => QuestionDsl }
  // Đổi thứ tự câu trên dải phim: câu `questionId` ở `from` chuyển tới vị trí `to` (không còn khớp thì bỏ qua).
  | { type: 'moveQuestion'; from: number; to: number; questionId: string }
  // Đưa câu do AI làm lại vào đúng thẻ (`questionId` phải còn khớp, nếu không thì bỏ qua) và nhớ câu cũ để hoàn tác.
  | { type: 'applyRegenerated'; index: number; questionId: string; question: QuestionDsl; schemaVersion?: '1.2.0' }
  // Trả câu cũ về, chỉ khi thẻ vẫn đang đúng là câu AI vừa đưa vào.
  | { type: 'undoRegenerated'; index: number; questionId: string }
  // Đổi thời gian/điểm mặc định của game: mọi câu đang theo mặc định cũ đổi theo (xem utils/gameDefaults).
  | { type: 'setGameDefault'; field: DefaultField; value: number }
  // Áp game AI đã sửa theo chat (POST /games/{id}/revise) thay cả bản nháp, nhớ bản cũ để hoàn tác.
  | { type: 'applyChatRevision' | 'applyRegeneratedGame'; content: GameDsl }
  // Trả bản nháp về trước lần áp gần nhất, chỉ khi bản nháp vẫn đúng là game AI vừa đưa vào.
  | { type: 'undoChatRevision' }
  // Thay cả bản nháp bằng bản sao lưu trong trình duyệt (giáo viên chọn "Khôi phục").
  | { type: 'restore'; content: GameDsl; manualSave?: boolean }
  // Lưu thành công: `snapshot` là đúng nội dung đã gửi. Nếu giáo viên gõ thêm trong lúc chờ thì `draft` vẫn giữ phần mới đó.
  | { type: 'saved'; snapshot: GameDsl; manualSave?: EditorState['manualSave'] }
  // Cắt khoảng trắng hai đầu của mọi chuỗi nội dung (bản này cũng là bản được gửi lên, nên đã cắt từ trước khi gửi).
  | { type: 'normalize' }

export function createEditorState(content: GameDsl): EditorState {
  return { baseline: content, draft: content, undo: {}, chatUndo: null, manualSave: null }
}

const without = (undo: EditorState['undo'], questionId: string): EditorState['undo'] => {
  if (!(questionId in undo)) return undo

  const { [questionId]: _removed, ...rest } = undo

  return rest
}

export const isDirty = (state: EditorState) => !deepEqual(state.draft, state.baseline)

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'setTitle':
      return { ...state, draft: { ...state.draft, metadata: { ...state.draft.metadata, title: action.title } } }
    case 'setTopic':
      return { ...state, draft: { ...state.draft, metadata: { ...state.draft.metadata, topic: action.topic } } }
    case 'setTimerEnabled': {
      const { timerEnabled: _previous, ...base } = state.draft.metadata
      const metadata = action.enabled ? base : { ...base, timerEnabled: false }
      return { ...state, draft: { ...state.draft, metadata } }
    }
    case 'setPresentation': {
      const merged = { ...state.draft.metadata.presentation, ...action.presentation }
      const presentation = Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== undefined)) as GamePresentation
      const { presentation: _previous, ...base } = state.draft.metadata
      const metadata = Object.keys(presentation).length === 0 ? base : { ...base, presentation }
      return { ...state, draft: { ...state.draft, metadata } }
    }
    case 'setGameDefault': {
      const questions = applyGameDefault(state.draft.questions as QuestionDsl[], action.field, action.value)
      // Câu nào bị đổi theo thì hết hoàn tác, như khi sửa tay câu đó.
      const undo = questions.reduce((left, question, position) => (question === state.draft.questions[position] ? left : without(left, question.id)), state.undo)

      return { ...state, draft: { ...state.draft, questions } as GameDsl, undo }
    }
    case 'updateQuestion': {
      const current = state.draft.questions[action.index]

      // Vị trí không có hoặc không còn là câu đó (đổi câu, khôi phục sao lưu) thì bỏ qua.
      if (!current || current.id !== action.questionId) return state

      const updated = action.update(current)

      if (updated === current) return state

      const questions = state.draft.questions.map((question, position) => (position === action.index ? updated : question))

      // Sửa tiếp chính câu này thì câu cũ không còn hoàn tác được (hoàn tác sẽ làm mất phần vừa sửa).
      return { ...state, draft: { ...state.draft, questions } as GameDsl, undo: without(state.undo, action.questionId) }
    }
    case 'moveQuestion': {
      const { from, to } = action

      if (state.draft.questions[from]?.id !== action.questionId || to < 0 || to >= state.draft.questions.length || from === to) return state

      const questions = [...state.draft.questions]
      questions.splice(to, 0, ...questions.splice(from, 1))

      return { ...state, draft: { ...state.draft, questions } as GameDsl }
    }
    case 'applyRegenerated': {
      const current = state.draft.questions[action.index]

      if (!current || current.id !== action.questionId || action.question.id !== action.questionId) return state

      const questions = state.draft.questions.map((question, position) => (position === action.index ? action.question : question))

      return {
        ...state,
        draft: { ...state.draft, questions, schemaVersion: action.schemaVersion ?? state.draft.schemaVersion } as GameDsl,
        manualSave: new Set([...(state.manualSave ?? []), action.questionId]),
        undo: { ...state.undo, [action.questionId]: {
          previous: current, applied: action.question, previousManual: state.manualSave?.has(action.questionId) ?? false,
        } },
      }
    }
    case 'undoRegenerated': {
      const entry = state.undo[action.questionId]
      const current = state.draft.questions[action.index]

      if (!entry || !current || current.id !== action.questionId) return state

      // Thẻ không còn là câu AI vừa đưa vào (không nên xảy ra vì sửa tiếp đã xóa mục này): chỉ bỏ mục, không ghi đè.
      if (!deepEqual(current, entry.applied)) return { ...state, undo: without(state.undo, action.questionId) }

      const questions = state.draft.questions.map((question, position) => (position === action.index ? entry.previous : question))

      const schemaVersion = state.draft.schemaVersion === '1.2.0' && state.baseline.schemaVersion === '1.1.0'
        && questions.every((question) => !question.audioUrl) ? '1.1.0' : state.draft.schemaVersion
      const remaining = state.manualSave ? new Set(state.manualSave) : null
      if (!entry.previousManual) remaining?.delete(action.questionId)
      return {
        ...state,
        draft: { ...state.draft, questions, schemaVersion } as GameDsl,
        undo: without(state.undo, action.questionId),
        manualSave: remaining?.size ? remaining : null,
      }
    }
    case 'applyRegeneratedGame':
    case 'applyChatRevision':
      return {
        ...state,
        draft: action.content,
        undo: {},
        chatUndo: { previous: state.draft, applied: action.content },
        manualSave: action.type === 'applyRegeneratedGame' ? new Set(['*']) : state.manualSave,
      }
    case 'undoChatRevision':
      if (!state.chatUndo || !deepEqual(state.draft, state.chatUndo.applied)) return { ...state, chatUndo: null }
      return { ...state, draft: state.chatUndo.previous, chatUndo: null,
        manualSave: state.manualSave?.has('*') ? null : state.manualSave }
    case 'restore':
      return { ...state, draft: action.content, undo: {}, chatUndo: null, manualSave: action.manualSave === true ? new Set(['*']) : null }
    case 'saved':
      return { ...state, baseline: action.snapshot, manualSave: action.manualSave === state.manualSave ? null : state.manualSave }
    case 'normalize': {
      // Chuẩn bị lưu: cắt khoảng trắng bản nháp. Hoàn tác giữ nguyên (lưu lỗi thì câu AI vẫn chưa lưu), chỉ cập nhật "câu đang hiện" theo bản đã cắt để hoàn tác vẫn nhận ra thẻ chưa bị sửa.
      const draft = trimContent(state.draft)
      const undo = Object.fromEntries(
        Object.entries(state.undo).map(([id, entry]) => [id, { ...entry, applied: draft.questions.find((question) => question.id === id) ?? entry.applied }]),
      )

      return { ...state, draft, undo }
    }
  }
}
