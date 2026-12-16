import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { gameStatusLabel, gameTypeLabel, gradeLevelLabel, subjectLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import { ROUTES } from '../../routes/paths'
import type { AutosaveStatus } from '../../hooks/useGameEditor'
import Button from '../Button'
import Icon from '../ui/Icon'
import LetterTiles from '../ui/LetterTiles'
import SubjectChip from '../ui/SubjectChip'
import { describedBy } from '../ui/formStyles'
import { subjectTheme } from '../ui/subjectTheme'

interface EditorTopBarProps {
  title: string
  // Ô sửa tên ngay trên tiêu đề (bản B "Bàn soạn bài"): giá trị thô, lỗi dưới ô, khóa khi đang hỏi khôi phục.
  titleValue: string
  titleError?: string
  titleDisabled?: boolean
  onTitleChange: (title: string) => void
  // Chip "⏱ 75 giây · 20 điểm mỗi câu ▾" mở khung cài đặt chung của game (`settingsId`).
  settingsSummary: string
  settingsOpen: boolean
  settingsId: string
  onToggleSettings: () => void
  // Số câu đạt luật xuất bản / tổng số câu, ghi kèm nút Xuất bản.
  readyCount: number
  /** false khi còn lỗi cấp game ngăn xuất bản (không gắn với câu nào). */
  gameReady?: boolean
  subject: string
  gradeLevel: string
  gameType: string
  questionCount: number
  gameStatus: string
  isPublished: boolean
  autosave: AutosaveStatus
  // Số lỗi kiểm tra còn lại khi autosave = 'blocked'.
  issueCount: number
  // Còn chữ vừa gõ chưa vào bản đang soạn (đang kiểm tra từ ngữ): chưa cho Chơi thử trên bản cũ.
  applying: boolean
  // Đang xuất bản (đã gồm lưu).
  publishing: boolean
  saving: boolean
  // Đang chơi thử: ẩn nhãn tự lưu và hai nút (như thanh lưu cũ), chỉ còn phần nhận diện game.
  playing: boolean
  // Lưu lỗi nhưng thử lại vô ích (ví dụ phòng chơi chưa kết thúc): chỉ báo, không mời thử lại.
  canRetry: boolean
  manualSaveRequired?: boolean
  showSaveDraft?: boolean
  onSaveDraft?: () => void
  onViewIssues: () => void
  onRetry: () => void
  /** Vắng thì không có nút Xuất bản (trò chơi tự do chưa phát hành cho lớp được). */
  onPublish?: () => void
  onPlayTest: () => void
  extraActions?: ReactNode
}

// Thanh trên cùng của trình soạn thảo: tên game, nhãn tự lưu (chữ + chấm, không chỉ màu; nằm trong role="status" để đọc to khi đổi) và hai nút Chơi thử / Xuất bản.
export default function EditorTopBar({
  title,
  titleValue,
  titleError,
  titleDisabled = false,
  onTitleChange,
  settingsSummary,
  settingsOpen,
  settingsId,
  onToggleSettings,
  readyCount,
  gameReady = true,
  subject,
  gradeLevel,
  gameType,
  questionCount,
  gameStatus,
  isPublished,
  autosave,
  issueCount,
  applying,
  publishing,
  saving,
  playing,
  canRetry,
  manualSaveRequired,
  showSaveDraft,
  onSaveDraft,
  onViewIssues,
  onRetry,
  onPublish,
  onPlayTest,
  extraActions,
}: EditorTopBarProps) {
  const text = viText.editor.save
  const theme = subjectTheme(subject)
  const tile = [{ glyph: theme.tiles[0], className: `bg-white border-2 ${theme.chipBorder} ${theme.ink}` }]

  // Chấm màu: brand = đã lưu, sun = đang chờ/chưa lưu, warn = lỗi (không dùng đỏ gắt).
  let label: string
  let dot = 'bg-sun'
  let tone = 'text-ink'

  if (publishing) {
    label = viText.editor.publish.publishing
  } else if (applying) {
    label = text.applying
  } else if (autosave === 'saved') {
    label = text.autosaved
    dot = 'bg-brand'
    tone = 'text-brand-strong'
  } else if (autosave === 'saving') {
    label = text.autosaving
  } else if (autosave === 'blocked') {
    label = text.autosaveBlocked(issueCount)
    dot = 'bg-warn-ink'
    tone = 'text-warn-ink'
  } else if (autosave === 'error') {
    label = text.autosaveFailed
    dot = 'bg-warn-ink'
    tone = 'text-warn-ink'
  } else if (autosave === 'manualSave') {
    label = 'Đang xem bản AI · Chưa lưu'
  } else if (autosave === 'waitingRestore') {
    label = text.autosaveWaitingRestore
  } else {
    label = text.autosavePending
  }

  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4 sm:gap-y-3">
      <Link
        to={ROUTES.workspace}
        aria-label={text.backToGamesLabel}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-surface text-xl font-extrabold text-ink shadow-sm hover:bg-brand-soft max-sm:self-start"
      >
        <span aria-hidden="true">‹</span>
      </Link>
      <LetterTiles tiles={tile} className="hidden shrink-0 pb-1 sm:flex" />
      <div className="min-w-0 flex-1 basis-0 sm:basis-72">
        {/* Đang chơi thử thì chỉ hiện tên; lúc soạn, tên là ô sửa được ngay tại chỗ và h1 chỉ dành cho trình đọc màn hình. */}
        <h1 className={playing ? 'font-display text-2xl font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-3xl' : 'sr-only'}>{title}</h1>
        {playing ? null : (
          <>
            <textarea
              id="game-title"
              rows={2}
              value={titleValue}
              disabled={titleDisabled}
              placeholder={viText.editor.untitled}
              aria-label={viText.editor.titleLabel}
              aria-required="true"
              aria-invalid={titleError ? true : undefined}
              aria-describedby={describedBy('game-title', { error: Boolean(titleError) })}
              onChange={(event) => onTitleChange(event.target.value.replace(/\r?\n/g, ' '))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault()
              }}
              className={[
                'block w-full resize-none rounded-xl border-2 bg-transparent px-1 py-0.5 font-display text-2xl font-extrabold leading-tight [overflow-wrap:anywhere] [field-sizing:content] text-ink transition focus:bg-surface focus:outline-none focus:ring-4 disabled:opacity-60 sm:text-3xl',
                titleError ? 'border-rose-600 focus:ring-rose-600/15' : 'border-transparent hover:border-line focus:border-brand focus:ring-brand/15',
              ].join(' ')}
            />
            {titleError ? (
              <p id="game-title-error" className="mt-1 flex items-start gap-2 text-sm font-semibold text-rose-800">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{titleError}</span>
              </p>
            ) : null}
          </>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <SubjectChip subject={subject} label={`${subjectLabel(subject)} · ${gradeLevelLabel(gradeLevel)}`} />
          <span className="rounded-full bg-paper px-3 py-1 text-sm font-bold text-ink">
            {text.questionsOf(gameTypeLabel(gameType), questionCount)}
          </span>
          <span
            className={[
              'rounded-full px-3 py-1 text-sm font-bold',
              isPublished ? 'bg-brand-soft text-brand-strong' : 'bg-sun-soft text-ink ring-1 ring-sun',
            ].join(' ')}
          >
            {gameStatusLabel(gameStatus)}
          </span>
          {playing ? null : (
            <button
              type="button"
              aria-expanded={settingsOpen}
              aria-controls={settingsOpen ? settingsId : undefined}
              onClick={onToggleSettings}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-surface px-3 text-sm font-bold text-ink transition hover:border-brand/50"
            >
              <span>Thông tin trò chơi</span>
              <span aria-hidden="true" className="hidden text-xs text-ink-soft sm:inline">{settingsSummary}</span>
              <span aria-hidden="true" className={settingsOpen ? 'rotate-180 transition' : 'transition'}>▾</span>
            </button>
          )}
        </div>
      </div>
      {playing ? null : (
        <>
      <div className={`flex flex-wrap items-center gap-2 text-sm font-bold max-sm:basis-full sm:min-h-11 ${tone}`}>
        {/* Chỉ nhãn nằm trong vùng đọc to; hai nút để ngoài để trình đọc màn hình không đọc lại tên nút mỗi lần nhãn đổi. */}
        <p role="status" className="flex items-center gap-2">
          <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
          <span>{label}</span>
        </p>
        {!publishing && !applying && autosave === 'blocked' ? (
          <button type="button" onClick={onViewIssues} className="min-h-11 px-2 font-bold underline">
            {text.showIssues}
          </button>
        ) : null}
        {!publishing && !applying && autosave === 'error' && canRetry ? (
          <button type="button" onClick={onRetry} className="min-h-11 px-2 font-bold underline">
            {text.retry}
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2 sm:ml-auto sm:gap-3">
        {extraActions}
        {manualSaveRequired || showSaveDraft ? (
          <Button id="save-draft-button" type="button" onClick={onSaveDraft} disabled={saving || applying}>Lưu bản nháp</Button>
        ) : null}
        <Button id="play-test-button" type="button" variant="secondary" disabled={applying} onClick={onPlayTest}>
          <Icon name="play" className="mr-2 h-4 w-4" />
          {viText.editor.play.button}
        </Button>
        {onPublish ? <Button id="publish-button" type="button" onClick={onPublish} disabled={saving || applying || manualSaveRequired}>
          {publishing ? viText.editor.publish.publishing : isPublished ? viText.editor.publish.buttonAgain : viText.editor.publish.button}
          {/* Còn lỗi cấp game (vd. tên trống) thì không hiện "2/2 sẵn sàng": nhãn đó chỉ đếm câu và sẽ mâu thuẫn với lỗi. */}
          {publishing || questionCount === 0 || !gameReady ? null : (
            <span aria-hidden="true" className="ml-2 rounded-full bg-brand-base/60 px-2 py-0.5 text-xs font-bold">{viText.editor.readyBadge(readyCount, questionCount)}</span>
          )}
        </Button> : null}
      </div>
        </>
      )}
    </header>
  )
}
