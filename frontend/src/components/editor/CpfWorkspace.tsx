import { useLayoutEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { viText } from '../../constants/viText'
import CpfRenderer from '../../games/cpf/CpfRenderer'
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard'
import { ROUTES } from '../../routes/paths'
import { saveCpfGame } from '../../services/reviseService'
import { isCpfGameResponse, type CpfGameResponse } from '../../types/game-response.types'
import { parseApiError } from '../../utils/apiError'
import Button from '../Button'
import ButtonLink from '../ButtonLink'
import RegenerateGameButton from './RegenerateGameButton'
import ReviseChatPanel from './ReviseChatPanel'

const reviseText = viText.reviseChat

/**
 * Trình xem game ngoài danh mục (`gameType` CUSTOM, CPF v2.0.0): giáo viên chơi thử bản xem trước. Chưa có form sửa nội dung CPF;
 * sửa bằng trò chuyện: AI trả bản sửa, giáo viên chơi thử bản đó rồi chọn giữ (lưu) hoặc bỏ.
 */
export default function CpfWorkspace({ game }: { game: CpfGameResponse }) {
  // Đổi key để chơi lại từ đầu mà không giữ trạng thái màn cũ.
  const [run, setRun] = useState(0)
  const [revised, setRevised] = useState<CpfGameResponse | null>(null)
  const previewPending = useRef(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const openPreview = useRef<HTMLButtonElement>(null)
  const closePreview = useRef<HTMLButtonElement>(null)
  const queryClient = useQueryClient()
  const shown = revised ?? game
  const { cpf } = shown
  useUnsavedChangesGuard(Boolean(revised), viText.editor.save.leaveConfirm)

  useLayoutEffect(() => {
    const preview = dialog.current
    const opener = openPreview.current
    if (!preview) return
    if (!focused) {
      preview.setAttribute('open', '')
      return
    }
    preview.removeAttribute('open')
    if (preview.showModal) preview.showModal()
    else preview.setAttribute('open', '')
    closePreview.current?.focus()
    return () => {
      if (preview.close) preview.close()
      else preview.removeAttribute('open')
      opener?.focus()
    }
  }, [focused])

  const keep = async () => {
    if (!revised) return
    setSaving(true)
    try {
      await saveCpfGame(game.gameId, revised.cpf)
      // Làm mới cả game đang mở và danh sách (tên game có thể đã đổi).
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['game'] }), queryClient.invalidateQueries({ queryKey: ['games'] })])
      previewPending.current = false
      setRevised(null)
      setNotice(viText.reviseChat.kept)
    } catch (error) {
      setNotice(parseApiError(error, viText.reviseChat.errorFallback).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div inert={focused} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-ink-soft">Trò chơi tự do · {cpf.content.rounds.length} màn</p>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{cpf.metadata.title}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <button ref={openPreview} type="button" className="min-h-11 rounded-xl bg-brand px-4 font-bold text-white"
            onClick={() => setFocused(true)}>
            Chơi thử toàn màn hình
          </button>
          <RegenerateGameButton gameId={game.gameId} gameType="CUSTOM" disabled={saving || Boolean(revised)}
            onPreview={(preview) => {
              if (!isCpfGameResponse(preview) || previewPending.current) return false
              previewPending.current = true
              setRevised(preview)
              setNotice(null)
              setRun((n) => n + 1)
              return true
            }}
          />
          <Button type="button" variant="secondary" onClick={() => setRun((n) => n + 1)}>
            Chơi lại từ đầu
          </Button>
          <ButtonLink to={ROUTES.workspace} variant="secondary">
            Về danh sách game
          </ButtonLink>
        </div>
      </div>
      {revised ? <p className="rounded-xl bg-sun-soft px-4 py-3 text-base font-semibold">{reviseText.cpfPreviewing}</p> : null}
      <dialog ref={dialog} className={focused ? 'cpf-focus' : 'relative m-0 w-full max-w-none overflow-hidden rounded-card bg-surface p-2 shadow-card sm:p-4'}
        aria-label={cpf.metadata.title} onCancel={(event) => { event.preventDefault(); setFocused(false) }}>
        <CpfRenderer key={`${run}-${revised ? 'revised' : 'saved'}`} mode="preview" game={cpf}
          viewportControls={focused ? (
            <button ref={closePreview} type="button" className="cpf-focus-close" onClick={() => setFocused(false)}>
              Thoát chơi thử
            </button>
          ) : undefined} />
        {focused ? <p role="status" className="cpf-focus-rotate">Xoay ngang điện thoại để chơi nhé!</p> : null}
      </dialog>
      <div inert={focused}>
      <ReviseChatPanel
        gameId={game.gameId}
        blockedReason={revised ? reviseText.cpfDecideFirst : null}
        onRevised={(next) => {
          if (!isCpfGameResponse(next) || previewPending.current) return reviseText.errorFallback
          previewPending.current = true
          setRevised(next)
          setNotice(null)
          return reviseText.cpfApplied
        }}
        actions={
          <>
            {revised ? (
              <div className="flex flex-wrap gap-3">
                <Button type="button" onClick={() => void keep()} disabled={saving}>
                  {saving ? reviseText.cpfSaving : 'Lưu bản nháp'}
                </Button>
                <Button type="button" variant="secondary" disabled={saving} onClick={() => { previewPending.current = false; setRevised(null) }}>
                  {reviseText.cpfDiscard}
                </Button>
              </div>
            ) : null}
            <p role="status" className="text-sm text-ink-soft">
              {notice}
            </p>
          </>
        }
      />
      </div>
    </div>
  )
}
