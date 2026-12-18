import type { KeyboardEvent, ReactNode } from 'react'
import Button from '../../Button'
import { viText } from '../../../constants/viText'
import type { GameType, QuestionDsl } from '../../../types/game-dsl.types'
import type { ValidationIssue } from '../../../utils/gameValidation'
import CommonOnlyForm from './CommonOnlyForm'
import CommonFieldsForm from './CommonFieldsForm'
import { QUESTION_FORMS } from './questionForms'
import type { QuestionTab } from './questionEditorFocus'

const tabs = [
  ['content', 'Sửa câu'],
  ['settings', 'Thiết lập câu'],
] as const

interface QuestionEditorProps {
  gameType: GameType
  question: QuestionDsl
  // Số thứ tự câu hiển thị (từ 1).
  number: number
  issues: ReadonlyArray<ValidationIssue>
  onUpdate: (update: (question: QuestionDsl) => QuestionDsl) => void
  // Việc đi kèm cả thẻ câu (ví dụ nút "Yêu cầu AI làm lại"), đặt cạnh tiêu đề.
  headerAction?: ReactNode
  settingsAction?: ReactNode
  tab?: QuestionTab
  onTabChange?: (tab: QuestionTab) => void
}

export default function QuestionEditor({ gameType, question, number, issues, onUpdate, headerAction, settingsAction, tab = 'content', onTabChange }: QuestionEditorProps) {
  // Loại chưa có form riêng thì chỉ sửa được trường chung, nội dung chữ chỉ đọc (`CommonOnlyForm`).
  const Form = QUESTION_FORMS[gameType] ?? CommonOnlyForm
  const shortcut = (event: KeyboardEvent, current: QuestionTab) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 'content' : event.key === 'End' ? 'settings' : current === 'content' ? 'settings' : 'content'
    onTabChange?.(next)
    document.getElementById(`question-tab-${next}`)?.focus()
  }

  return (
    <section aria-labelledby="question-editor-title" className="space-y-4 rounded-2xl border-2 border-ink/10 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="question-editor-title" className="text-lg font-extrabold">
          {viText.editor.form.heading} {number}
        </h2>
        {headerAction}
      </div>
      {onTabChange ? (
        <div role="tablist" aria-label="Chỉnh sửa câu hỏi" className="grid grid-cols-2 gap-2">
          {tabs.map(([id, label]) => (
            <Button key={id} role="tab" type="button" id={`question-tab-${id}`}
              aria-selected={id === tab} aria-controls={`question-tabpanel-${id}`} tabIndex={id === tab ? 0 : -1}
              variant={id === tab ? 'primary' : 'secondary'} onClick={() => onTabChange(id)}
              onKeyDown={(event) => shortcut(event, id)}>
              {label}
            </Button>
          ))}
        </div>
      ) : null}
      <div id="question-tabpanel-content" hidden={tab !== 'content'}
        role={onTabChange ? 'tabpanel' : undefined} aria-labelledby={onTabChange ? 'question-tab-content' : undefined}>
        <Form gameType={gameType} question={question} issues={issues} onUpdate={onUpdate} />
      </div>
      <div id="question-tabpanel-settings" hidden={tab !== 'settings'}
        role={onTabChange ? 'tabpanel' : undefined} aria-labelledby={onTabChange ? 'question-tab-settings' : undefined}>
        <CommonFieldsForm gameType={gameType} question={question} issues={issues} onUpdate={onUpdate} idPrefix="question-settings" narration={settingsAction} />
      </div>
    </section>
  )
}
