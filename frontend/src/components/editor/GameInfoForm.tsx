import { viText } from '../../constants/viText'
import type { ReactNode } from 'react'
import type { GameMetadata } from '../../types/game-dsl.types'
import type { DefaultField } from '../../utils/gameDefaults'
import { QUESTION_LIMITS } from '../../utils/questionSpecs'
import NumberField from './forms/NumberField'
import type { GameDefaults } from './forms/GameDefaultsContext'
import { gameFieldError as errorOf } from '../../utils/gameValidation'
import type { ValidationIssue } from '../../utils/gameValidation'
import FormField from '../ui/FormField'
import { describedBy, inputClass } from '../ui/formStyles'

interface GameInfoFormProps {
  id?: string
  metadata: GameMetadata
  issues: ReadonlyArray<ValidationIssue>
  // Đang hỏi khôi phục bản sao lưu: chưa cho sửa để không ghi đè lên bản đang chờ quyết định.
  disabled?: boolean
  onTopicChange: (topic: string) => void
  // Công tắc đếm ngược của cả game; vắng thì không hiện.
  onTimerEnabledChange?: (enabled: boolean) => void
  // Thời gian/điểm mặc định của game (suy ra từ các câu); vắng khi chưa có câu nào.
  defaults?: GameDefaults
  onDefaultChange?: (field: DefaultField, value: number) => void
  // Việc ít dùng của cả game (ví dụ "Tạo lại toàn bộ trò chơi"), đặt cuối khung.
  actions?: ReactNode
}

// Khung "Cài đặt chung" mở từ chip trên thanh trên cùng: chủ đề, thời gian/điểm mặc định và việc của cả game. Tên game sửa ngay trên tiêu đề.
export default function GameInfoForm({ id, metadata, issues, disabled = false, onTopicChange, onTimerEnabledChange, defaults = {}, onDefaultChange, actions }: GameInfoFormProps) {
  const text = viText.editor
  const topicError = errorOf(issues, 'metadata.topic')

  return (
    <section id={id} aria-labelledby="game-info-title" className="space-y-4 rounded-card bg-surface p-5 shadow-card sm:p-6">
      <h2 id="game-info-title" className="text-lg font-extrabold">
        {text.infoHeading}
      </h2>
      <div>
        <FormField id="game-topic" label={text.topicLabel} required error={topicError}>
          <input
            id="game-topic"
            type="text"
            value={metadata.topic}
            disabled={disabled}
            onChange={(event) => onTopicChange(event.target.value)}
            aria-invalid={topicError ? true : undefined}
            aria-describedby={describedBy('game-topic', { error: Boolean(topicError) })}
            className={inputClass(Boolean(topicError))}
          />
        </FormField>
      </div>
      {onTimerEnabledChange ? (
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={metadata.timerEnabled === false}
            disabled={disabled}
            onChange={(event) => onTimerEnabledChange(!event.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          {text.form.noTimerLabel}
        </label>
      ) : null}
      {onDefaultChange && defaults.timeLimitSeconds !== undefined && metadata.timerEnabled !== false && defaults.points !== undefined ? (
        <div className="@container space-y-2">
          <div className="grid gap-4 @md:grid-cols-2">
            <NumberField
              id="game-default-time"
              label={text.form.defaultTimeLabel}
              value={defaults.timeLimitSeconds}
              limits={QUESTION_LIMITS.timeLimitSeconds}
              disabled={disabled}
              commitOnBlur
              onCommit={(value) => onDefaultChange('timeLimitSeconds', value)}
            />
            <NumberField
              id="game-default-points"
              label={text.form.defaultPointsLabel}
              value={defaults.points}
              limits={QUESTION_LIMITS.points}
              disabled={disabled}
              commitOnBlur
              onCommit={(value) => onDefaultChange('points', value)}
            />
          </div>
          <p className="text-sm text-ink-soft">{text.form.defaultsHint}</p>
        </div>
      ) : null}
      {actions ? <div className="flex flex-wrap gap-3 border-t-2 border-line pt-4">{actions}</div> : null}
    </section>
  )
}
