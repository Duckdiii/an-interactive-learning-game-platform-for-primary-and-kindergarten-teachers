import { useAddressed } from '../../hooks/useAddressed'
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTeacherIdentity } from '../../hooks/useTeacherIdentity'
import { viText } from '../../constants/viText'
import { gameQueryKey } from '../../hooks/useGame'
import { AUTOSAVE_DELAY_MS, type AutosaveStatus } from '../../hooks/useGameEditor'
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard'
import { saveCpfGame } from '../../services/reviseService'
import type { CpfGame } from '../../types/cpf-game.types'
import { isCpfGameResponse, type CpfGameResponse } from '../../types/game-response.types'
import { parseApiError } from '../../utils/apiError'
import Button from '../Button'
import AssistantDrawer, { AssistantLauncher } from './AssistantDrawer'
import { CpfGameSettings, CpfRoundForm } from './CpfContentForm'
import { draftProblem, moveRound, roundProblem } from './cpfDraft'
import CpfPlayPanel from './CpfPlayPanel'
import CpfPreviewCard from './CpfPreviewCard'
import EditorLayout, { type EditorPane } from './EditorLayout'
import EditorTopBar from './EditorTopBar'
import QuestionList from './QuestionList'
import RegenerateGameButton from './RegenerateGameButton'
import ReviseChatPanel from './ReviseChatPanel'

const text = viText.editor

/**
 * Trình sửa game ngoài danh mục (`gameType` CUSTOM, CPF v2.0.0), cùng bố cục và cách lưu với trình sửa 10 loại game:
 * sửa tay và AI chat thì tự lưu; "Tạo lại toàn bộ" thì xem trước rồi mới bấm "Lưu bản nháp".
 */
export default function CpfWorkspace({ game }: { game: CpfGameResponse }) {
  const reviseText = useAddressed(viText.reviseChat)
  const queryClient = useQueryClient()
  const owner = useTeacherIdentity().cacheOwner ?? ''
  // Bản đang sửa chưa lên máy chủ; null là đang khớp bản đã lưu.
  const [draft, setDraft] = useState<CpfGame | null>(null)
  const [manual, setManual] = useState(false)
  // Bản trước khi AI áp, để hoàn tác một bước; sửa tay tiếp thì bỏ.
  const [undo, setUndo] = useState<CpfGame | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [selected, setSelected] = useState(0)
  const [pane, setPane] = useState<EditorPane>('preview')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [playing, setPlaying] = useState(false)
  // Đếm số lần nội dung đổi (sửa tay, áp AI, hoàn tác): AI chat trả lời sau đó thì không áp, kẻo đè mất.
  const edits = useRef(0)
  const editsWhenSent = useRef(0)

  const cpf = draft ?? game.cpf
  const index = Math.min(selected, cpf.content.rounds.length - 1)
  const problem = draftProblem(cpf)
  const title = cpf.metadata.title.trim() || text.untitled
  useUnsavedChangesGuard(draft !== null, text.save.leaveConfirm)

  const change = (next: CpfGame) => {
    edits.current += 1
    setDraft(next)
    setUndo(null)
    setSaveError([])
    setNotice(null)
  }

  // "Xem lỗi" / "Chơi thử" khi còn lỗi: chuyển tới câu lỗi; lỗi ở phần chung thì mở khung thông tin.
  const showProblem = () => {
    const bad = cpf.content.rounds.findIndex((_, i) => roundProblem(cpf, i))
    if (bad >= 0) setSelected(bad)
    else setSettingsOpen(true)
    setPane('preview')
  }

  const save = async () => {
    if (!draft) return
    if (draftProblem(draft)) return showProblem()
    const sent = draft
    setSaving(true)
    setSaveError([])
    try {
      const response = await saveCpfGame(game.gameId, sent)
      // Ghi ngay bản máy chủ trả về: tải lại có lỗi thì form cũng không quay về bản cũ.
      queryClient.setQueryData(gameQueryKey(owner, game.gameId), response)
      // Làm mới cả game đang mở và danh sách (tên game có thể đã đổi).
      await queryClient.invalidateQueries({ queryKey: ['games'] })
      // Gõ thêm trong lúc chờ thì giữ lại để lưu lượt sau.
      setDraft((current) => (current === sent ? null : current))
      setManual(false)
    } catch (error) {
      const parsed = parseApiError(error, 'Chưa lưu được trò chơi.')
      setSaveError([parsed.message, ...Object.values(parsed.fieldErrors)])
    } finally {
      setSaving(false)
    }
  }

  const saveLatest = useRef(save)
  useEffect(() => { saveLatest.current = save })
  const autosaveHeld = !draft || manual || Boolean(problem) || saving || saveError.length > 0
  useEffect(() => {
    if (autosaveHeld) return
    const timer = setTimeout(() => void saveLatest.current(), AUTOSAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [draft, autosaveHeld])

  // Rời trang (kể cả nút Back) trong lúc chờ tự lưu: lưu ngay. Bản AI chờ bấm Lưu và bản còn lỗi thì không gửi.
  const leaving = useRef<CpfGame | null>(null)
  useEffect(() => { leaving.current = draft && !manual && !problem ? draft : null })
  useEffect(() => () => {
    if (!leaving.current) return
    void saveCpfGame(game.gameId, leaving.current)
      .then((response) => queryClient.setQueryData(gameQueryKey(owner, game.gameId), response))
      .catch(() => {})
  }, [game.gameId, owner, queryClient])

  const discardAi = () => {
    edits.current += 1
    setDraft(null)
    setManual(false)
    setUndo(null)
    setSaveError([])
    setNotice(reviseText.undone)
  }

  const autosave: AutosaveStatus =
    saving ? 'saving'
      : saveError.length ? 'error'
        : !draft ? 'saved'
          : problem ? 'blocked'
            : manual ? 'manualSave' : 'pending'

  const applyAi = (next: CpfGame, needsSave: boolean) => {
    edits.current += 1
    setUndo(cpf)
    // AI không sinh musicId: giữ bản nhạc giáo viên đã chọn khi áp bản AI sửa hoặc làm lại.
    setDraft(cpf.world.musicId ? { ...next, world: { ...next.world, musicId: cpf.world.musicId } } : next)
    setManual(needsSave)
    setSaveError([])
    setSelected(0)
  }

  const items = cpf.content.rounds.map((round, i) => ({ summary: round.prompt, hasIssue: Boolean(roundProblem(cpf, i)) }))

  return (
    <div className="space-y-4 sm:space-y-6">
      <EditorTopBar
        title={title}
        titleValue={cpf.metadata.title}
        titleError={cpf.metadata.title.trim() ? undefined : 'Tên trò chơi còn trống.'}
        onTitleChange={(value) => change({ ...cpf, metadata: { ...cpf.metadata, title: value.slice(0, 100) } })}
        settingsSummary="lời dặn, hình, chuyển động"
        settingsOpen={settingsOpen}
        settingsId="game-settings"
        onToggleSettings={() => setSettingsOpen((open) => !open)}
        readyCount={0}
        subject={cpf.metadata.subject}
        gradeLevel={cpf.metadata.gradeLevel}
        gameType="CUSTOM"
        questionCount={items.length}
        gameStatus={game.status}
        isPublished={game.status === 'PUBLISHED'}
        autosave={autosave}
        issueCount={items.filter((item) => item.hasIssue).length || 1}
        applying={false}
        publishing={false}
        saving={saving}
        playing={playing}
        canRetry
        manualSaveRequired={manual && draft !== null}
        onSaveDraft={() => void save()}
        onViewIssues={showProblem}
        onRetry={() => void save()}
        onPlayTest={() => (problem ? showProblem() : setPlaying(true))}
        extraActions={
          <RegenerateGameButton gameId={game.gameId} gameType="CUSTOM" disabled={saving || draft !== null}
            onPreview={(preview) => {
              if (!isCpfGameResponse(preview)) return false
              applyAi(preview.cpf, true)
              setNotice('AI đã làm lại trò chơi. Bạn có thể chơi thử trước khi lưu.')
              return true
            }}
          />
        }
      />

      {playing ? null : (
        <p className="rounded-2xl bg-sun-soft px-4 py-3 text-base font-semibold">{text.publish.freeGameUnsupported}</p>
      )}

      <AssistantDrawer open={assistantOpen && !playing} returnFocusId="assistant-launcher" onClose={() => setAssistantOpen(false)}>
        <ReviseChatPanel
          gameId={game.gameId}
          // AI sửa từ bản đã lưu trên máy chủ: bản đang sửa phải hợp lệ và lưu xong đã.
          blockedReason={problem ? reviseText.fixFirst : draft || saving ? reviseText.waitSave : null}
          onSending={() => { editsWhenSent.current = edits.current }}
          onRevised={(revised) => {
            if (!isCpfGameResponse(revised)) return reviseText.errorFallback
            if (edits.current !== editsWhenSent.current) {
              setNotice(reviseText.editedMeanwhile)
              return reviseText.editedMeanwhile
            }
            applyAi(revised.cpf, false)
            setNotice(reviseText.applied)
          }}
          actions={
            <>
              {undo ? (
                <Button type="button" variant="secondary" disabled={saving}
                  onClick={() => {
                    // Bản AI chưa lưu thì bỏ là xong; đã lưu rồi thì đưa bản cũ vào để tự lưu lại.
                    edits.current += 1
                    setDraft(manual ? null : undo)
                    setManual(false)
                    setSaveError([])
                    setUndo(null)
                    setNotice(reviseText.undone)
                  }}>
                  {reviseText.undo}
                </Button>
              ) : null}
              <p role="status" className="text-sm text-ink-soft">{notice}</p>
            </>
          }
        />
      </AssistantDrawer>

      {settingsOpen && !playing ? <CpfGameSettings id="game-settings" game={cpf} onChange={change} /> : null}

      {playing ? (
        <CpfPlayPanel game={cpf} onExit={() => {
          setPlaying(false)
          requestAnimationFrame(() => document.getElementById('play-test-button')?.focus())
        }} />
      ) : (
        <>
          {/* Ngăn trợ lý thường đang đóng: lời báo và cách bỏ bản AI chưa lưu phải nằm trên trang. */}
          {manual && draft ? (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-brand/30 bg-brand-soft/40 p-4">
              <p className="text-base font-bold">{reviseText.cpfPreviewing}</p>
              <Button type="button" variant="secondary" disabled={saving} onClick={discardAi}>{reviseText.cpfDiscard}</Button>
            </div>
          ) : null}

          {saveError.length || (draft && problem) ? (
            <ul role="alert" className="rounded-xl bg-sun-soft px-4 py-3 text-base font-semibold">
              {(saveError.length ? saveError : [problem]).map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          ) : null}

          <section id="question-strip" aria-labelledby="question-strip-title" className="flex flex-col gap-2 rounded-card bg-surface p-3 shadow-card sm:gap-4 sm:p-5 lg:flex-row lg:items-start">
            <div className="shrink-0 lg:w-36 lg:pt-2">
              <h2 id="question-strip-title" className="font-display text-lg font-extrabold">{text.stripTitle}</h2>
              <p className="text-sm text-ink-soft">{text.stripHint(items.length)}</p>
            </div>
            <div className="min-w-0 flex-1">
              <QuestionList items={items} selectedIndex={index}
                onSelect={(next) => { setSelected(next); setPane('preview') }}
                onMove={saving ? undefined : (from, to) => { change(moveRound(cpf, from, to)); setSelected(to) }} />
            </div>
          </section>

          <EditorLayout
            pane={pane}
            onPaneChange={setPane}
            preview={<CpfRoundForm key={cpf.content.rounds[index].id} game={cpf} index={index} onChange={change} />}
            see={
              <div className="space-y-4">
                <CpfPreviewCard game={cpf} index={index} />
                <AssistantLauncher id="assistant-launcher" open={assistantOpen} onOpen={() => setAssistantOpen(true)} />
              </div>
            }
          />
        </>
      )}
    </div>
  )
}
