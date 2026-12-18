import type { ReactNode } from 'react'
import { useId } from 'react'
import { viText } from '../../constants/viText'
import type { ValidationIssue } from '../../utils/gameValidation'

interface PublishReadinessProps {
  // Lỗi của bản đang soạn theo luật XUẤT BẢN (chặt hơn lưu).
  issues: ReadonlyArray<ValidationIssue>
  questionCount: number
  onSelectQuestion: (index: number, issue: ValidationIssue) => void
  onSelectGameInfo: (issue: ValidationIssue) => void
}

const text = viText.editor.readiness

// Khối "Sẵn sàng xuất bản?" ở cột phải: câu nào đạt, câu nào còn lỗi, bấm để tới đúng chỗ cần sửa.
// Câu báo lỗi của validateGame đã có tiền tố "Câu N: " / "Trò chơi: " nên hiện nguyên văn.
export default function PublishReadiness({ issues, questionCount, onSelectQuestion, onSelectGameInfo }: PublishReadinessProps) {
  const titleId = useId()
  const incomplete = new Set(issues.map((issue) => issue.questionIndex))
  const okNumbers = Array.from({ length: questionCount }, (_, index) => index).filter((index) => !incomplete.has(index)).map((index) => index + 1)
  const problems = [...issues].sort((a, b) => (a.questionIndex ?? -1) - (b.questionIndex ?? -1))
  const ready = issues.length === 0 && questionCount > 0

  return (
    <section aria-labelledby={titleId} className="space-y-3 rounded-card bg-surface p-4 shadow-card">
      <h2 id={titleId} className="font-display text-lg font-extrabold">
        {text.title}
      </h2>
      <ul className="max-h-56 space-y-2 overflow-y-auto text-sm">
        {questionCount === 0 ? (
          <Row mark="!" tone="warn">
            {text.noQuestions}
          </Row>
        ) : null}
        {ready ? (
          <Row mark="✓" tone="ok">
            {text.allReady.replace('{n}', String(questionCount))}
          </Row>
        ) : okNumbers.length > 0 ? (
          <Row mark="✓" tone="ok">
            {text.someReady.replace('{list}', okNumbers.join(', '))}
          </Row>
        ) : null}
        {problems.map((issue) => (
          <Row key={`${issue.questionIndex}-${issue.field}-${issue.code}-${issue.message}`} mark="!" tone="warn">
            <button type="button" onClick={() => issue.questionIndex === null ? onSelectGameInfo(issue) : onSelectQuestion(issue.questionIndex, issue)} className="min-h-11 text-left underline">
              {issue.message}
            </button>
          </Row>
        ))}
      </ul>
    </section>
  )
}

function Row({ mark, tone, children }: { mark: string; tone: 'ok' | 'warn'; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={`mt-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-black ${
          tone === 'ok' ? 'bg-brand text-white' : 'bg-warn-soft text-warn-ink'
        }`}
      >
        {mark}
      </span>
      <span className={`min-w-0 self-center font-semibold ${tone === 'warn' ? 'text-warn-ink' : 'text-ink'}`}>{children}</span>
    </li>
  )
}
