import { useState } from 'react'
import { GAME_TYPE_VALUES, gameTypeLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import type { GameUnderstanding } from '../../types/understanding.types'
import Button from '../Button'
import CorkBoard from '../classroom/CorkBoard'
import StickyNote from '../classroom/StickyNote'
import GameTypePreview from './GameTypePreview'
import Icon from '../ui/Icon'
import { inputClass, textareaClass } from '../ui/formStyles'

interface UnderstandingCardProps {
  understanding: GameUnderstanding | null
  pending: boolean
  // Trợ lý còn câu hỏi chưa được trả lời: chưa cho tạo game để thẻ không thiếu thông tin.
  awaitingAnswer: boolean
  // Môn của bài, để hình minh họa kiểu chơi hợp chủ đề khi chưa có câu mẫu.
  subject?: string
  onChange: (next: GameUnderstanding) => void
  onConfirm: () => void
}

const text = viText.chat.card

type TextField = 'learningGoal' | 'childAction' | 'setting'

interface CardFieldProps {
  id: string
  label: string
  value: string
  disabled: boolean
  multiline?: boolean
  hint?: string
  onCommit: (next: string) => void
}

/**
 * Ô chữ của thẻ: sửa tại chỗ, chỉ báo lên khi rời ô để mỗi phím gõ không làm vẽ lại cả thẻ. Nơi dùng đặt `key={value}` nên thẻ mới từ trợ
 * lý dựng lại ô với giá trị mới (không cần đồng bộ bản nháp bằng effect).
 */
function CardField({ id, label, value, disabled, multiline = false, hint, onCommit }: CardFieldProps) {
  const [draft, setDraft] = useState(value)
  const common = {
    id,
    value: draft,
    disabled,
    'aria-describedby': hint ? `${id}-hint` : undefined,
    onBlur: () => draft !== value && onCommit(draft),
  }

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-bold text-ink-soft">
        {label}
      </label>
      {multiline ? (
        <textarea {...common} rows={4} onChange={(event) => setDraft(event.target.value)} className={textareaClass(false)} />
      ) : (
        <input {...common} maxLength={200} onChange={(event) => setDraft(event.target.value)} className={inputClass()} />
      )}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

const toLines = (text: string) =>
  text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 20).map((line) => line.slice(0, 100))

// Bảng ghim "AI hiểu ý cô thế này" (cột phải): giấy vàng là phần AI hiểu (sửa tại chỗ), giấy tím là phần AI tự đoán, giấy hồng là phần
// hệ thống làm thay; khung trắng bên dưới để chọn kiểu chơi, chơi thử câu mẫu rồi bấm tạo game.
export default function UnderstandingCard({ understanding, pending, awaitingAnswer, subject = '', onChange, onConfirm }: UnderstandingCardProps) {
  const heading = (
    <h2 id="understanding-title" className="mb-4 font-display text-xl font-extrabold">
      {text.title}
    </h2>
  )

  if (!understanding) {
    return (
      <CorkBoard labelledBy="understanding-title">
        {heading}
        <p className="rounded-md bg-paper p-4 text-base text-ink-soft">{pending ? text.waiting : text.empty}</p>
      </CorkBoard>
    )
  }

  const card = understanding
  // Thứ tự cố định theo danh sách kiểu chơi, để bấm chọn không làm các nút nhảy chỗ (kiểu lạ như CUSTOM xếp cuối).
  const rank = (type: string) => {
    const index = GAME_TYPE_VALUES.indexOf(type)
    return index === -1 ? GAME_TYPE_VALUES.length : index
  }
  const options = [...new Set([card.gameType, ...card.alternativeGameTypes])].sort((a, b) => rank(a) - rank(b))
  const setField = (field: TextField, value: string) => onChange({ ...card, [field]: value.trim() })
  const contentValue = card.content.join('\n')
  const typeLabel = (type: string) => (type === 'CUSTOM' ? text.customLabel : gameTypeLabel(type))
  const chooseType = (type: string) =>
    onChange({ ...card, gameType: type, alternativeGameTypes: options.filter((option) => option !== type) })

  return (
    <CorkBoard labelledBy="understanding-title">
      {heading}
      <ul className="page-in space-y-6 pt-2">
        <StickyNote tone="yellow" label={text.lessonNote} tilt={false}>
          <div className="space-y-3">
            <CardField key={`goal:${card.learningGoal}`} id="card-goal" label={text.learningGoal} value={card.learningGoal} disabled={pending}
              onCommit={(value) => setField('learningGoal', value)} />
            <CardField key={`action:${card.childAction}`} id="card-action" label={text.childAction} value={card.childAction} disabled={pending}
              onCommit={(value) => setField('childAction', value)} />
            <CardField key={`content:${contentValue}`} id="card-content" label={text.content} value={contentValue} disabled={pending} multiline
              hint={text.contentHint} onCommit={(value) => onChange({ ...card, content: toLines(value) })} />
            <CardField key={`setting:${card.setting}`} id="card-setting" label={text.setting} value={card.setting} disabled={pending}
              onCommit={(value) => setField('setting', value)} />
          </div>
        </StickyNote>

        {card.assumptions.length > 0 ? (
          <StickyNote tone="lilac" label={text.guessNote}>
            <p className="text-sm font-bold">{text.assumptions}</p>
            <ul className="list-disc space-y-0.5 pl-5 text-sm">
              {card.assumptions.map((item, index) => (
                <li key={`${index}-${item}`}>{item}</li>
              ))}
            </ul>
          </StickyNote>
        ) : null}

        {card.unsupported.length > 0 ? (
          <StickyNote tone="pink" label={text.swapNote}>
            <p className="text-sm font-bold">{text.unsupported}</p>
            <ul className="space-y-1 text-sm">
              {card.unsupported.map((item, index) => (
                <li key={`${index}-${item.need}`}>
                  <span className="font-semibold">{item.need}</span> → {item.fallback}
                </li>
              ))}
            </ul>
          </StickyNote>
        ) : null}
      </ul>

      <div className="mt-6 space-y-4 rounded-2xl bg-surface p-4 shadow-card">
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold text-ink-soft">{text.gameType}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={type === card.gameType}
                disabled={pending}
                onClick={() => chooseType(type)}
                className={[
                  'min-h-11 rounded-xl border-2 px-3 text-base font-bold',
                  type === card.gameType ? 'border-brand bg-brand-soft text-brand-strong' : 'border-ink/20 bg-surface text-ink',
                ].join(' ')}
              >
                {typeLabel(type)}
              </button>
            ))}
          </div>
        </fieldset>

        <GameTypePreview gameType={card.gameType} label={typeLabel(card.gameType)} subject={subject} />

        {awaitingAnswer && !pending ? (
          <p id="card-confirm-hint" className="text-sm text-ink-soft">
            {text.answerFirst}
          </p>
        ) : null}
        <Button
          type="button"
          size="lg"
          fullWidth
          disabled={pending || awaitingAnswer}
          aria-describedby={awaitingAnswer && !pending ? 'card-confirm-hint' : undefined}
          onClick={onConfirm}
          className="gap-2"
        >
          <Icon name="check" />
          {text.confirm}
        </Button>
      </div>
    </CorkBoard>
  )
}
