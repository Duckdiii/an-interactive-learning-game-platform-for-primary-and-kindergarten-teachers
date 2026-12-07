import { useRef, useState } from 'react'
import { viText } from '../../../constants/viText'
import type { MatchingPair, MatchingQuestion } from '../../../types/game-dsl.types'
import { QUESTION_LIMITS, TYPE_LIMITS } from '../../../utils/questionSpecs'
import { resolveAssetUrl } from '../../../utils/assetResolver'
import Button from '../../Button'
import Icon from '../../ui/Icon'
import CheckedTextField from './CheckedTextField'
import CommonFieldsForm from './CommonFieldsForm'
import type { QuestionFormProps } from './formTypes'
import { cleanMessage, fieldMessage } from './issueText'
import { addPair, canAddPair, canRemovePair, firstUnusedPairNumber, removePairById, setSideFieldById } from './matchingEditing'
import type { Side } from './matchingEditing'

const LIMITS = TYPE_LIMITS.MATCHING
const SIDES: ReadonlyArray<Side> = ['left', 'right']

const focusLater = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus())

// Form sửa câu MATCHING theo bản vẽ "F6 – Bàn soạn bài": mỗi cặp là MỘT HÀNG (hình nhỏ + chữ bên trái ⇄ chữ bên phải, nút "•••").
// "•••" mở phần chi tiết ngay dưới hàng: mô tả hình của hai bên và nút xóa cặp. Mỗi bên vẫn là CHỮ hoặc MÔ TẢ HÌNH (cần ít nhất một),
// 3 đến 6 cặp, không trùng nhau. Mọi thay đổi là một bản vá áp lên câu HIỆN HÀNH; cặp nhận diện bằng MÃ CẶP (`pairId`), vừa là `key`
// (chữ gõ dở đi theo đúng cặp) vừa là cách bản vá tìm lại cặp; mã mới tăng dần và không dùng lại trong phiên, nên bản vá về muộn
// của cặp đã xóa không rơi nhầm vào cặp mới.
export default function MatchingForm({ gameType, question: raw, issues, onUpdate }: QuestionFormProps) {
  const text = viText.editor.form
  const question = raw as MatchingQuestion
  const nextNumber = useRef(firstUnusedPairNumber(question.pairs))
  // Cặp đang mở phần chi tiết (theo mã cặp). Cặp có lỗi ở mô tả hình được mở sẵn và GIỮ mở khi lỗi hết (ô đang gõ không bị ẩn đi).
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const imageErrorIds = question.pairs
    .filter((_, index) => SIDES.some((side) => fieldMessage(issues, `pairs[${index}].${side}.visualPrompt`)))
    .map((pair) => pair.pairId)

  if (imageErrorIds.some((pairId) => !expanded.has(pairId))) setExpanded(new Set([...expanded, ...imageErrorIds]))
  const canAdd = canAddPair(question)
  const canRemove = canRemovePair(question)
  // Lỗi cấp danh sách (số cặp, mã cặp, các bên trùng nhau...) có thể có nhiều dòng.
  const listMessages = issues.filter((issue) => issue.field === 'pairs').map((issue) => cleanMessage(issue.message))
  const countHint = text.pairsHint.replace('{min}', String(LIMITS.pairs.min)).replace('{max}', String(LIMITS.pairs.max))
  const limitNote = !canAdd
    ? text.maxPairsReached.replace('{max}', String(LIMITS.pairs.max))
    : !canRemove
      ? text.minPairsReached.replace('{min}', String(LIMITS.pairs.min))
      : ''
  const describedBy = ['matching-pairs-hint', listMessages.length > 0 ? 'matching-pairs-errors' : ''].filter(Boolean).join(' ')

  const toggle = (pairId: string) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (!next.delete(pairId)) next.add(pairId)
      return next
    })

  const handleAdd = () => {
    // Chốt chặn: nút đã bị khóa khi đủ số cặp, nhưng bàn phím/trình đọc màn hình không được phép vượt giới hạn.
    if (!canAdd) return

    const pairId = `p${nextNumber.current++}`

    onUpdate((current) => addPair(current as MatchingQuestion, pairId))
    focusLater(`${idPrefix(pairId)}-left-text`)
  }

  const handleRemove = (pairId: string) => {
    if (!canRemove) return

    const index = question.pairs.findIndex((pair) => pair.pairId === pairId)
    const neighbour = question.pairs[index + 1] ?? question.pairs[index - 1]

    onUpdate((current) => removePairById(current as MatchingQuestion, pairId))
    // Nút Xóa vừa bị gỡ khỏi trang: đưa tiêu điểm về cặp kế cận để người dùng bàn phím không mất vị trí.
    if (neighbour) focusLater(`${idPrefix(neighbour.pairId)}-left-text`)
  }

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3" aria-describedby={describedBy}>
        <legend className="text-base font-semibold text-ink">{text.pairsLegend}</legend>
        <p id="matching-pairs-hint" className="text-sm text-ink-soft">
          {countHint}
        </p>

        {/* Tiêu đề cột chỉ để nhìn: mỗi ô đã nằm trong nhóm có tên "Bên trái"/"Bên phải". */}
        <div aria-hidden="true" className="hidden grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)_2.75rem] gap-2 px-1 text-xs font-extrabold uppercase tracking-wide text-ink-soft sm:grid">
          <span>
            {text.leftSide} <span className="font-semibold normal-case">· {text.leftSideRole}</span>
          </span>
          <span />
          <span>
            {text.rightSide} <span className="font-semibold normal-case">· {text.rightSideRole}</span>
          </span>
        </div>

        <ol className="space-y-3">
          {question.pairs.map((pair, index) => {
            const prefix = idPrefix(pair.pairId)
            const open = expanded.has(pair.pairId)
            const needs = SIDES.flatMap((side) => {
              const message = fieldMessage(issues, `pairs[${index}].${side}`)
              return message ? [{ side, message }] : []
            })

            return (
              <li key={pair.pairId}>
                <fieldset className={['rounded-2xl transition', open ? 'bg-paper/70 p-2 ring-2 ring-line' : ''].join(' ')}>
                  <legend className="sr-only">
                    {text.pairLabel} {index + 1}
                  </legend>
                  <div className="flex flex-wrap items-start gap-2 sm:grid sm:grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)_2.75rem]">
                    <SideCell pair={pair} side="left" index={index} issues={issues} onCommit={(field, value) => onUpdate((current) => setSideFieldById(current as MatchingQuestion, pair.pairId, 'left', field, value))} />
                    <span aria-hidden="true" className="hidden h-12 place-items-center text-xl font-bold text-brand sm:grid">
                      ⇄
                    </span>
                    <SideCell pair={pair} side="right" index={index} issues={issues} onCommit={(field, value) => onUpdate((current) => setSideFieldById(current as MatchingQuestion, pair.pairId, 'right', field, value))} />
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`${prefix}-details`}
                      aria-label={`${text.pairDetails} ${index + 1}`}
                      onClick={() => toggle(pair.pairId)}
                      className={[
                        'grid h-12 w-11 shrink-0 place-items-center rounded-xl border-2 text-lg font-black leading-none transition',
                        open ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line bg-surface text-ink-soft hover:border-brand/50',
                      ].join(' ')}
                    >
                      <span aria-hidden="true">•••</span>
                    </button>
                  </div>

                  {needs.map(({ side, message }) => (
                    <p key={side} id={`${prefix}-${side}-need`} className="mt-1.5 flex items-start gap-2 text-sm font-semibold text-rose-800">
                      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{message}</span>
                    </p>
                  ))}

                  {/* Ẩn bằng `hidden`, không gỡ khỏi trang: ô vừa gõ còn đang kiểm tra từ ngữ thì đóng lại vẫn áp được nội dung. */}
                  <div id={`${prefix}-details`} hidden={!open} className="mt-3 space-y-3 rounded-xl bg-surface p-3">
                      <div className="grid gap-3">
                        {SIDES.map((side) => (
                          <ImageField
                            key={side}
                            pair={pair}
                            side={side}
                            index={index}
                            issues={issues}
                            onCommit={(value) => onUpdate((current) => setSideFieldById(current as MatchingQuestion, pair.pairId, side, 'visualPrompt', value))}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-line pt-3">
                        <Button
                          type="button"
                          variant="secondary"
                          className="hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                          disabled={!canRemove}
                          aria-describedby={canRemove ? undefined : 'matching-pairs-limit'}
                          onClick={() => handleRemove(pair.pairId)}
                        >
                          {text.removePair} {index + 1}
                        </Button>
                      </div>
                  </div>
                </fieldset>
              </li>
            )
          })}
        </ol>

        {listMessages.length > 0 ? (
          <ul id="matching-pairs-errors" className="space-y-1">
            {listMessages.map((message) => (
              <li key={message} className="flex items-start gap-2 text-sm font-semibold text-rose-800">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{message}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <button
          type="button"
          disabled={!canAdd}
          aria-describedby={canAdd ? undefined : 'matching-pairs-limit'}
          onClick={handleAdd}
          className="flex min-h-12 w-full items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-brand/40 font-bold text-brand-strong transition hover:border-brand hover:bg-brand-soft/40 disabled:cursor-not-allowed disabled:border-line disabled:text-ink-soft"
        >
          <span aria-hidden="true">+</span>
          {text.addPair}
          {canAdd ? <span aria-hidden="true" className="font-semibold">{text.pairsLeft(LIMITS.pairs.max - question.pairs.length)}</span> : null}
        </button>
        <p id="matching-pairs-limit" className="text-sm text-ink-soft">
          {limitNote}
        </p>
      </fieldset>

      <CommonFieldsForm gameType={gameType} question={question} issues={issues} onUpdate={onUpdate} idPrefix="matching" />
    </div>
  )
}

// Tiền tố id của các ô trong một cặp, theo MÃ CẶP (không theo vị trí) để tiêu điểm sau thêm/xóa tìm đúng ô.
const idPrefix = (pairId: string) => `matching-${pairId}`

interface SideProps {
  pair: MatchingPair
  side: Side
  index: number
  issues: QuestionFormProps['issues']
}

// Ô một bên trên hàng: hình nhỏ (nếu đã có) + chữ. Lỗi "cần chữ hoặc mô tả hình" nằm dưới hàng và được nối vào nhóm của bên đó.
function SideCell({ pair, side, index, issues, onCommit }: SideProps & { onCommit: (field: 'text', value: string) => void }) {
  const text = viText.editor.form
  const value = pair[side]
  const base = `pairs[${index}].${side}`
  const needError = fieldMessage(issues, base)
  const title = side === 'left' ? text.leftSide : text.rightSide
  const prefix = `${idPrefix(pair.pairId)}-${side}`
  const assetUrl = value.imageUrl || resolveAssetUrl(value.text, value.visualPrompt)

  return (
    <fieldset
      className="flex min-w-40 flex-1 items-start gap-2"
      aria-describedby={needError ? `${prefix}-need` : undefined}
    >
      <legend className="sr-only">{title}</legend>
      {assetUrl ? (
        <img src={assetUrl} alt="" aria-hidden="true" className="h-12 w-12 shrink-0 rounded-xl border-2 border-line bg-surface object-contain p-1" />
      ) : value.visualPrompt ? (
        <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-dashed border-line bg-surface text-lg">
          🖼
        </span>
      ) : null}
      <CheckedTextField
        id={`${prefix}-text`}
        label={`${text.sideTextLabel} (${title.toLowerCase()})`}
        compact
        placeholder={value.visualPrompt ? text.imageOnly : text.sideTextLabel}
        required={false}
        invalid={Boolean(needError)}
        value={value.text ?? ''}
        limits={LIMITS.sideText}
        error={fieldMessage(issues, `${base}.text`)}
        onCommit={(next) => onCommit('text', next)}
      />
    </fieldset>
  )
}

// Mô tả hình của một bên, trong phần chi tiết của cặp; kèm cho biết hình đang lấy từ đâu.
function ImageField({ pair, side, index, issues, onCommit }: SideProps & { onCommit: (value: string) => void }) {
  const text = viText.editor.form
  const value = pair[side]
  const base = `pairs[${index}].${side}`
  const title = side === 'left' ? text.leftSide : text.rightSide
  const assetUrl = value.imageUrl || resolveAssetUrl(value.text, value.visualPrompt)

  return (
    <div className="space-y-2">
      <CheckedTextField
        id={`${idPrefix(pair.pairId)}-${side}-image`}
        label={`${text.sideImageLabel} (${title.toLowerCase()})`}
        required={false}
        invalid={Boolean(fieldMessage(issues, base))}
        value={value.visualPrompt ?? ''}
        limits={QUESTION_LIMITS.visualPrompt}
        error={fieldMessage(issues, `${base}.visualPrompt`)}
        onCommit={onCommit}
      />
      {assetUrl ? (
        <p className="flex items-center gap-2 text-xs text-ink-soft">
          <img src={assetUrl} alt="" aria-hidden="true" className="h-6 w-6 rounded-md border border-line bg-surface object-contain" />
          {value.imageUrl ? text.imageAssigned : text.imageFromKeyword}
        </p>
      ) : null}
    </div>
  )
}
