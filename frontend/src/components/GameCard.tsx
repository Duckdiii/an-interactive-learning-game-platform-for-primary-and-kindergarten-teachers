import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { resolveShareUrl } from '../config/studentApp'
import { gameStatusLabel, gameTypeLabel, gradeLevelLabel } from '../constants/labels'
import { viText } from '../constants/viText'
import { useCopyToClipboard } from '../hooks/useCopyToClipboard'
import { resultsLink } from '../utils/insights'
import { shelfOf } from '../utils/gameShelves'
import { formatRelativeTime } from '../utils/relativeTime'
import { useNewGameIds } from '../utils/newGames'
import { ROUTES, presentPath } from '../routes/paths'
import type { GameSummary } from '../types/game-summary.types'
import { buttonClass } from './buttonStyles'
import Card from './ui/Card'
import SubjectChip from './ui/SubjectChip'
import { subjectTheme } from './ui/subjectTheme'

export interface GameCardActions {
  onDuplicate?: (game: GameSummary) => void
  onUnpublish?: (game: GameSummary) => void
  busy?: boolean
  // Bản sao vừa nhân bản: viền nổi để cô thấy ngay là thẻ nào.
  highlightId?: string | null
}

interface GameCardProps {
  game: GameSummary
  // Chế độ chọn nhiều để xóa: ô đánh dấu ở góc ảnh bìa.
  selection?: { selected: boolean; onToggle: () => void }
  actions?: GameCardActions
}

const TILE_CLASS = 'grid h-16 w-16 place-items-center rounded-2xl border-2 bg-surface font-display text-4xl font-bold'

export default function GameCard({ game, selection, actions }: GameCardProps) {
  const isPublished = game.status === 'PUBLISHED'
  const isPlayed = shelfOf(game) === 'PLAYED'
  const hasPlayHistory = (game.playCount ?? 0) > 0
  const isBusy = Boolean(actions?.busy)
  // Game vừa tạo bằng AI trong phiên này: chỉ nằm trong bộ nhớ của tab, hết khi giáo viên mở game.
  const isNew = useNewGameIds().has(game.gameId)
  const theme = subjectTheme(game.subject)
  const isCopy = actions?.highlightId === game.gameId
  // "Vừa xong", "Hôm qua"... đứng sau chữ "Sửa" nên viết thường chữ đầu.
  const relative = formatRelativeTime(game.updatedAt)
  const updated = relative.charAt(0).toLowerCase() + relative.slice(1)
  const editUrl = `${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(game.gameId)}`
  // Thẻ đã có nút "Soạn tiếp" thì menu không lặp lại "Sửa" (cùng một trang).
  const continuesEditing = !isPlayed && !isPublished
  // Cùng một địa chỉ cho "Trình chiếu" và "Sao chép liên kết": shareUrl của Backend nếu an toàn, nếu không thì ghép từ địa chỉ trang học sinh.
  const shareLink = game.shareCode ? resolveShareUrl(game.shareCode, game.shareUrl) : null

  const { copiedValue, copy } = useCopyToClipboard()
  const [copyFailed, setCopyFailed] = useState(false)
  const justCopied = Boolean(shareLink) && copiedValue === shareLink

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      moreRef.current?.focus()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const menuItemClass =
    'flex min-h-12 w-full items-center px-4 text-left text-base font-semibold text-ink hover:bg-brand-soft'

  // Mở trong thẻ mới để giáo viên kéo sang màn hình tivi.
  const presentLink = (
    <Link
      to={presentPath(game.gameId)}
      target="_blank"
      rel="noopener noreferrer"
      className={isPlayed ? menuItemClass : `${buttonClass('primary')} flex-1`}
      onClick={isPlayed ? () => {
        setMenuOpen(false)
        moreRef.current?.focus()
      } : undefined}
    >
      {viText.gameCard.present}{' '}
      <span className="sr-only">({viText.gameCard.presentHint})</span>
    </Link>
  )

  return (
    <Card as="article" padding="none" id={`card-${game.gameId}`} tabIndex={-1} className={`flex min-w-0 flex-1 flex-col ${isCopy ? 'ring-4 ring-brand' : ''}`}>
      <div className={`relative h-28 overflow-hidden rounded-t-card border-l-[6px] sm:h-36 ${theme.cover} ${theme.chipBorder}`}>
        {game.thumbnailUrl ? (
          <img src={game.thumbnailUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <>
            <div aria-hidden="true" className="flex h-full items-end justify-center gap-3 bg-[linear-gradient(145deg,rgba(255,255,255,0.55),transparent_68%)] pb-3 sm:items-center sm:pb-0">
              <span className={`-rotate-6 ${TILE_CLASS} ${theme.chipBorder} ${theme.ink}`}>
                {theme.tiles[0]}
              </span>
              <span className={`rotate-3 ${TILE_CLASS} ${theme.chipBorder} ${theme.ink}`}>
                {theme.tiles[1]}
              </span>
            </div>
            <span
              aria-hidden="true"
              className={`absolute -bottom-6 -right-6 h-24 w-24 rounded-full bg-current opacity-20 ${theme.mark}`}
            />
          </>
        )}
        {selection ? (
          <label className="absolute left-2 top-2 flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-2xl bg-surface/90 shadow-card">
            <input
              type="checkbox"
              checked={selection.selected}
              onChange={selection.onToggle}
              aria-label={viText.myGames.selectGame.replace('{title}', game.title)}
              className="h-6 w-6 cursor-pointer accent-brand"
            />
          </label>
        ) : null}
        <span
          className={[
            'absolute right-3 top-3 rounded-full px-3 py-1 text-sm font-bold',
            isPublished ? 'bg-brand text-white' : 'bg-surface text-warn-ink',
          ].join(' ')}
        >
          {gameStatusLabel(game.status)}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <SubjectChip subject={game.subject} />
          {isNew || isCopy ? (
            <span className="rounded-full bg-brand px-3 py-1 text-sm font-bold text-white">
              {isCopy ? viText.gameCard.copyBadge : viText.gameCard.newBadge}
            </span>
          ) : null}
        </div>

        <div className="min-w-0">
          <h3 className="line-clamp-2 break-words font-display text-lg font-bold leading-snug text-ink">
            {game.title}
          </h3>
          <p className="mt-1 text-sm text-ink-soft">
            {gradeLevelLabel(game.gradeLevel)} · {gameTypeLabel(game.gameType)}
            {game.questionCount ? ` · ${viText.gameCard.questions.replace('{n}', String(game.questionCount))}` : null}
          </p>
          {updated ? <p className="mt-0.5 text-sm text-ink-soft">{viText.gameCard.updated.replace('{time}', updated)}</p> : null}
          {game.playCount ? (
            <p className="mt-0.5 text-sm font-semibold text-brand-strong">{viText.gameCard.played.replace('{n}', String(game.playCount))}</p>
          ) : null}
          {/* Mã chơi để cô đọc to cho học sinh gõ ở trang /join (chọn được để sao chép tay). */}
          {isPublished && game.shareCode ? (
            <p className="mt-1 text-sm text-ink-soft">
              {viText.gameCard.codeLabel}{' '}
              <span className="select-all font-mono text-base font-bold tracking-widest text-ink">{game.shareCode}</span>
            </p>
          ) : null}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-1">
          {isPlayed ? (
            <Link to={resultsLink(game.gameId)} className={`${buttonClass('primary')} flex-1 text-center`}>
              {viText.gameCard.viewResults}
            </Link>
          ) : continuesEditing ? (
            <Link to={editUrl} className={`${buttonClass('secondary')} flex-1`}>
              {viText.gameCard.continueEdit}
            </Link>
          ) : presentLink}

          <div
            ref={menuRef}
            className="relative"
            // Tab ra khỏi nút và danh sách thao tác thì đóng (không để danh sách mở treo).
            onBlur={(event) => {
              if (!menuRef.current?.contains(event.relatedTarget as Node | null)) setMenuOpen(false)
            }}
          >
            <button
              ref={moreRef}
              type="button"
              aria-expanded={menuOpen}
              aria-controls={`more-${game.gameId}`}
              aria-label={viText.gameCard.moreActions.replace('{title}', game.title)}
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-2xl border-2 border-line bg-surface text-xl font-bold text-ink hover:bg-brand-soft"
            >
              <span aria-hidden="true">…</span>
            </button>
            {menuOpen ? (
              // Danh sách mở/đóng (disclosure), không dùng role=menu vì không có điều hướng bằng phím mũi tên.
              <div
                id={`more-${game.gameId}`}
                className="absolute bottom-full right-0 z-10 mb-2 w-52 overflow-hidden rounded-2xl border border-line bg-surface shadow-card-hover"
              >
                {continuesEditing ? null : (
                  <Link
                    to={editUrl}
                    onClick={() => setMenuOpen(false)}
                    className={menuItemClass}
                  >
                    {viText.gameCard.edit}
                  </Link>
                )}
                {isPlayed ? presentLink : isPublished || hasPlayHistory ? (
                  <Link
                    to={resultsLink(game.gameId)}
                    onClick={() => setMenuOpen(false)}
                    className={menuItemClass}
                  >
                    {viText.gameCard.viewResults}
                  </Link>
                ) : null}
                {shareLink ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false)
                      moreRef.current?.focus()
                      setCopyFailed(!(await copy(shareLink)))
                    }}
                    className={menuItemClass}
                  >
                    {viText.gameCard.copyLink}
                  </button>
                ) : null}
                {actions?.onDuplicate ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setMenuOpen(false)
                      moreRef.current?.focus()
                      actions.onDuplicate?.(game)
                    }}
                    className={`${menuItemClass} disabled:opacity-50`}
                  >
                    {viText.gameCard.duplicate}
                  </button>
                ) : null}
                {isPublished && actions?.onUnpublish ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setMenuOpen(false)
                      moreRef.current?.focus()
                      actions.onUnpublish?.(game)
                    }}
                    className={`${menuItemClass} text-warn-ink disabled:opacity-50`}
                  >
                    {viText.gameCard.unpublish}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Trình duyệt chặn clipboard (trang không an toàn...): nói rõ để cô tự chép liên kết, không im lặng. */}
        <p role="status" className={copyFailed || justCopied ? 'text-sm text-ink' : 'sr-only'}>
          {copyFailed ? viText.gameCard.copyFailed : justCopied ? viText.gameCard.copied : ''}
        </p>
      </div>
    </Card>
  )
}
