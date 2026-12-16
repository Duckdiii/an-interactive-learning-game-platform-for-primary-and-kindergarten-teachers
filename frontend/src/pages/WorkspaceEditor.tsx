import { useIsDesktop } from '../hooks/useIsDesktop'
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../components/Button'
import ButtonLink from '../components/ButtonLink'
import LoadingSpinner from '../components/LoadingSpinner'
import DraftRestoreNotice from '../components/editor/DraftRestoreNotice'
import EditorLayout from '../components/editor/EditorLayout'
import type { EditorPane } from '../components/editor/EditorLayout'
import AssistantDrawer, { AssistantLauncher } from '../components/editor/AssistantDrawer'
import GameInfoForm from '../components/editor/GameInfoForm'
import PublishReadiness from '../components/editor/PublishReadiness'
import { PresentationControls, PreviewLauncher } from '../components/editor/preview/LivePreview'
import Dialog from '../components/ui/Dialog'
import PlayTestBoundary from '../components/editor/PlayTestBoundary'
import { playTestPanelLoader } from '../components/editor/playTestPanelLoader'
import { PendingEditsContext } from '../components/editor/forms/PendingEditsContext'
import { buttonClass } from '../components/buttonStyles'
import RegenerateQuestionControls from '../components/editor/forms/RegenerateQuestionControls'
import QuestionEditor from '../components/editor/forms/QuestionEditor'
import { focusQuestionField, questionTabForField } from '../components/editor/forms/questionEditorFocus'
import type { QuestionTab } from '../components/editor/forms/questionEditorFocus'
import { VoiceContext } from '../components/editor/forms/VoiceContext'
import { GameDefaultsContext } from '../components/editor/forms/GameDefaultsContext'
import { gameDefault } from '../utils/gameDefaults'
import type { VoiceGender } from '../services/mediaService'
import QuestionList from '../components/editor/QuestionList'
import EditorTopBar from '../components/editor/EditorTopBar'
import OnboardingSpotlight from '../components/onboarding/OnboardingSpotlight'
import { useOnboarding } from '../components/onboarding/onboardingContext'
import NarrationPreviewControl from '../components/editor/NarrationPreviewControl'
import type { PlayTestQuestionNarration } from '../components/editor/usePlayTestNarrationAudio'
import { hasSourceAudio } from '../utils/audioUrl'
import PublishDialog from '../components/editor/PublishDialog'
import ErrorNotice from '../components/ui/ErrorNotice'
import LetterTiles from '../components/ui/LetterTiles'
import { MIXED_TILES } from '../components/ui/tileSets'
import { viText } from '../constants/viText'
import { unmarkNewGame } from '../utils/newGames'
import { useGame } from '../hooks/useGame'
import { useGameEditor } from '../hooks/useGameEditor'
import { usePageTitle } from '../hooks/usePageTitle'
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
import { ROUTES } from '../routes/paths'
import RegenerateGameButton from '../components/editor/RegenerateGameButton'
import CpfWorkspace from '../components/editor/CpfWorkspace'
import ReviseChatPanel from '../components/editor/ReviseChatPanel'
import { deepEqual, toContent } from '../utils/gameContent'
import { editorPresentation } from '../components/editor/preview/editorPresentation'
import { PresentationProvider } from '../player/theme/PresentationContext'
import { isCpfGameResponse, type GameResponse } from '../types/game-response.types'
import { parseApiError } from '../utils/apiError'
import { gameFieldError, groupByQuestion } from '../utils/gameValidation'
import type { ValidationIssue } from '../utils/gameValidation'
import { summarizeQuestions } from '../utils/questionSummary'

const text = viText.editor

// Màn chơi thử kéo theo renderer Canvas (react-konva): chỉ tải khi giáo viên bấm "Chơi thử" để trang soạn thảo mở nhanh.
const loadPlayTestPanel = () => playTestPanelLoader.load()

// Thẻ thông báo cho các trạng thái không có game để soạn (chưa chọn, không tìm thấy): tiêu đề h1 + lối về.
function EditorMessage({ title, description }: { title: string; description: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  // Từ khung chờ (role=status) chuyển sang thông báo này thì trình đọc màn hình không nghe gì: đưa tiêu điểm vào tiêu đề.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [])

  return (
    <section className="rounded-3xl border-2 border-dashed border-ink/20 bg-white p-6 sm:p-10">
      <LetterTiles tiles={MIXED_TILES} />
      <h1 ref={headingRef} tabIndex={-1} className="mt-8 text-2xl font-extrabold focus:outline-none sm:text-3xl">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-7 text-ink-soft">{description}</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <ButtonLink to={ROUTES.workspace}>{text.backToGames}</ButtonLink>
        <ButtonLink to={ROUTES.createGame} variant="secondary">
          {text.createInstead}
        </ButtonLink>
      </div>
    </section>
  )
}

// Khung giữ chỗ khi đang tải: hai khối cùng bố cục với trang thật để trang không giật khi dữ liệu về.
function EditorSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <LoadingSpinner label={text.loading} />
      <div aria-hidden="true" className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-16 animate-pulse rounded-xl bg-ink/10 motion-reduce:animate-none" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-ink/10 motion-reduce:animate-none" />
      </div>
    </div>
  )
}

const reviseText = viText.reviseChat

function EditorWorkspace({ game }: { game: GameResponse }) {
  // Số ô chữ còn chữ vừa gõ chưa vào bản đang soạn (xem `PendingEditsContext`). Khai báo trước hook để hoãn tự lưu trong lúc đó.
  const [pendingEdits, setPendingEdits] = useState(0)
  const guide = useOnboarding()
  const guideStep = guide?.active && guide.progress?.gameId === game.gameId ? guide.progress.step : null
  const [failedGuideAction, setFailedGuideAction] = useState<'PLAYED' | 'SAVED' | null>(null)
  const recordGuideProgress = async (action: 'PLAYED' | 'SAVED') => {
    const progress = await guide?.change(action, game.gameId)
    setFailedGuideAction(progress ? null : action)
  }
  const retryGuideProgress = failedGuideAction && !guide?.pending
    ? () => { void recordGuideProgress(failedGuideAction) }
    : undefined
  const editor = useGameEditor(game, {
    paused: pendingEdits > 0,
    onManualSaveSuccess: guideStep === 'SAVE' ? () => { void recordGuideProgress('SAVED') } : undefined,
  })
  const { draft } = editor
  useEffect(() => {
    if (guideStep === 'COMPLETE' && !editor.publishResult) {
      document.getElementById('onboarding-completed')?.focus()
    }
  }, [guideStep, editor.publishResult])

  // Đã mở game vừa tạo thì hết dấu "Mới" trên thẻ game.
  useEffect(() => unmarkNewGame(game.gameId), [game.gameId])
  const [selected, setSelected] = useState(0)
  const [pane, setPane] = useState<EditorPane>('preview')
  const isDesktop = useIsDesktop()
  const [questionTab, setQuestionTab] = useState<QuestionTab>('content')
  const [readinessOpen, setReadinessOpen] = useState(false)
  const [publishIssueQuestion, setPublishIssueQuestion] = useState<string | null>(null)
  // Khung "Cài đặt chung" (chủ đề, mặc định, tạo lại cả game) mở từ chip trên thanh trên cùng; ngăn trợ lý mở từ thẻ cuối cột phải.
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [moveNotice, setMoveNotice] = useState('')
  const [playing, setPlaying] = useState(() => new URLSearchParams(window.location.search).get('play') === '1')
  // Vừa nhờ AI làm lại (hoặc vừa hoàn tác) câu nào: để hiện thông báo kèm nút Hoàn tác. Nằm ở đây vì thẻ sửa câu được dựng lại sau khi áp câu mới.
  const [questionNarrations, setQuestionNarrations] = useState<Record<string, PlayTestQuestionNarration>>({})
  const setQuestionNarration = useCallback((questionId: string, narration?: PlayTestQuestionNarration) => {
    setQuestionNarrations((currentNarrations) => {
      const next = { ...currentNarrations }
      if (narration) next[questionId] = narration
      else delete next[questionId]
      return next
    })
  }, [])
  const [regenNotice, setRegenNotice] = useState<{ kind: 'applied' | 'undone'; questionId: string } | null>(null)
  const beginEdit = useCallback(() => {
    setPendingEdits((count) => count + 1)

    return () => setPendingEdits((count) => Math.max(0, count - 1))
  }, [])
  const applying = pendingEdits > 0 || editor.publishing
  const pendingApi = useMemo(() => ({ begin: beginEdit, pending: applying }), [beginEdit, applying])
  // Giọng đọc đang chọn cho các lần tạo giọng đọc (FLD-12): giữ ở đây để đổi sang câu khác vẫn còn nguyên.
  const [voice, setVoice] = useState<VoiceGender>('FEMALE')
  const language = draft.metadata.subject === 'ENGLISH' ? 'en-US' as const : 'vi-VN' as const
  const voiceApi = useMemo(() => ({ voice, setVoice, language }), [voice, language])
  // `lazy` ghi nhớ cả lần tải LỖI: muốn thử lại sau khi mạng ổn lại phải dựng `lazy` mới, nên tạo lại mỗi lần thoát khỏi màn chơi thử.
  const [PlayTestPanel, setPlayTestPanel] = useState(() => lazy(loadPlayTestPanel))
  // Đã bấm "Chơi thử" mà dữ liệu chưa đủ: lỗi được tính lại theo từng lần sửa để sửa xong là hết.
  const [playAttempted, setPlayAttempted] = useState(false)
  const summaries = useMemo(() => summarizeQuestions(draft), [draft])
  // Câu nào còn lỗi (tính trực tiếp, không đợi bấm Lưu) thì danh sách đánh dấu "Cần sửa".
  const playableNarrations = useMemo(() => Object.fromEntries(draft.questions.flatMap((question) => {
    const narration = questionNarrations[question.id]
    if (!narration || narration.gameId !== game.gameId || narration.audioText !== question.audioText
        || hasSourceAudio(question.audioUrl)) return []
    return [[question.id, narration] as const]
  })), [draft.questions, game.gameId, questionNarrations])
  const gameDefaults = useMemo(
    () => ({ timeLimitSeconds: gameDefault(draft.questions, 'timeLimitSeconds'), points: gameDefault(draft.questions, 'points') }),
    [draft.questions],
  )
  const issuesByQuestion = useMemo(() => groupByQuestion(editor.liveIssues), [editor.liveIssues])
  const readinessByQuestion = useMemo(() => groupByQuestion(editor.readinessIssues), [editor.readinessIssues])
  const items = draft.questions.map((question, position) => ({
    // Lời nhắn đầu tiên theo luật xuất bản, bỏ tiền tố "Câu N: " vì thẻ đã có số câu.
    note: readinessByQuestion.get(position)?.[0]?.message.replace(/^Câu \d+:\s*/, ''),
    summary: summaries[position],
    timeLimitSeconds: question.timeLimitSeconds,
    points: question.points,
    hasIssue: issuesByQuestion.has(position),
  }))
  const index = Math.min(selected, Math.max(0, items.length - 1))

  if (selected !== index) setSelected(index)
  const current = items[index]
  const isPublished = game.status === 'PUBLISHED'
  const title = draft.metadata.title.trim() || text.untitled
  const [reviseNotice, setReviseNotice] = useState<string | null>(null)
  // Bản nháp mới nhất (đọc trong callback trả về muộn) và bản nháp lúc gửi yêu cầu sửa.
  const draftRef = useRef(draft)
  useLayoutEffect(() => { draftRef.current = draft }, [draft])
  const sentDraft = useRef(draft)
  const formPresentation = editorPresentation({
    presentation: draft.metadata.presentation,
    subject: draft.metadata.subject,
    gameType: draft.gameType,
    topic: draft.metadata.topic,
    seed: draft.metadata.title,
  }).presentation
  const saveText = text.save
  const conflict = editor.saveError?.code === 'CONFLICT'

  useUnsavedChangesGuard(editor.dirty || applying, saveText.leaveConfirm)

  // Vừa áp câu AI làm lại (hoặc vừa hoàn tác): nút/hộp thoại đang giữ tiêu điểm vừa bị gỡ, đưa tiêu điểm tới thông báo để người dùng bàn phím và trình đọc màn hình không rơi về đầu trang.
  useEffect(() => {
    if (regenNotice) document.getElementById('regenerate-notice')?.focus()
  }, [regenNotice])

  // Đưa tiêu điểm tới ô cần chú ý (sau khi khôi phục hoặc khi lưu bị chặn) để người dùng bàn phím và trình đọc màn hình không mất vị trí.
  const focusField = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus())
  // Lỗi cấp trò chơi: tên nằm trên tiêu đề, chủ đề nằm trong khung cài đặt nên mở khung trước rồi mới đưa tiêu điểm tới.
  const focusGameField = (field: string) => {
    if (field === 'metadata.topic') setSettingsOpen(true)
    focusField(field === 'metadata.topic' ? 'game-topic' : 'game-title')
  }

  // "Xem lỗi" / "Thử lại" trên thanh trên cùng: `save()` kiểm tra lại, còn lỗi thì không gửi và hiện lỗi dưới từng ô; lỗi ở câu thì chuyển tới câu đầu tiên có lỗi.
  const handleSave = () => {
    setRegenNotice((notice) => (notice?.kind === 'undone' ? null : notice))
    const found = editor.save()
    const first = found.find((issue) => issue.questionIndex === null)

    if (first) focusGameField(first.field)
    else if (found[0]?.questionIndex != null) focusQuestion(found[0].questionIndex)
  }

  const publishText = text.publish

  const handlePublish = () => {
    setRegenNotice((notice) => (notice?.kind === 'undone' ? null : notice))

    const first = editor.publish().find((issue) => issue.questionIndex === null)

    if (first) focusGameField(first.field)
  }

  const closeSharePanel = () => {
    editor.dismissPublishResult()
    focusField('publish-button')
  }

  const playIssues = playAttempted ? editor.validate() : []

  const startPlay = () => {
    setPlayAttempted(true)

    // UC-03 luồng 2a: dữ liệu chưa đủ thì không mở màn chơi thử, giữ giáo viên ở màn soạn thảo.
    const found = editor.validate()

    if (found.length > 0) {
      const first = found.find((issue) => issue.questionIndex === null)

      if (first) focusGameField(first.field)
      else if (found[0]?.questionIndex != null) focusQuestion(found[0].questionIndex)

      return
    }

    setPlaying(true)
  }

  const exitPlay = () => {
    setPlaying(false)
    setPlayTestPanel(() => lazy(loadPlayTestPanel))
    setPlayAttempted(false)
    // Trở về đúng nút đã bấm để người dùng bàn phím không mất vị trí.
    focusField('play-test-button')
  }

  const choose = (next: number) => {
    setQuestionTab('content')
    setSelected(next)
    setRegenNotice(null)
    setPublishIssueQuestion(null)
    // Điện thoại: chọn câu trên dải phim thì chuyển sang khung sửa câu (dải phim vẫn hiện, tiêu điểm giữ nguyên).
    setPane('preview')
  }

  const focusQuestion = (next: number, forPublish = false, selectedIssue?: ValidationIssue) => {
    choose(next)
    const issue = selectedIssue ?? (forPublish ? readinessByQuestion : issuesByQuestion).get(next)?.[0]
    const issueField = issue?.field
    setQuestionTab(questionTabForField(issueField))
    if (forPublish) setPublishIssueQuestion(draft.questions[next]?.id ?? null)
    requestAnimationFrame(() => {
      if (focusQuestionField(issueField, issue?.message)) return
      const panel = document.getElementById('editor-pane-preview')
      panel?.focus({ preventScroll: true })
      panel?.scrollIntoView?.({ block: 'start' })
    })
  }

  // Đổi thứ tự trên dải phim: câu đang chọn vẫn được chọn ở vị trí mới. Nút "Đưa lên trước/ra sau" có thể vừa bị khóa (câu đã ở đầu/cuối):
  // khi đó đưa tiêu điểm về thẻ câu đang chọn để người dùng bàn phím không mất vị trí.
  const moveQuestion = (from: number, to: number) => {
    const selectedId = draft.questions[index]?.id
    const order = draft.questions.map((question) => question.id)

    order.splice(to, 0, ...order.splice(from, 1))
    editor.moveQuestion(from, to, draft.questions[from].id)
    setSelected(Math.max(0, order.indexOf(selectedId ?? '')))
    setMoveNotice(text.moved(from + 1, to + 1))
    requestAnimationFrame(() => {
      const active = document.activeElement

      if (!active || active === document.body || (active instanceof HTMLButtonElement && active.disabled)) {
        document.querySelector<HTMLElement>('#question-strip [aria-current="true"]')?.focus()
      }
    })
  }

  const currentQuestionId = current ? draft.questions[index]?.id : undefined
  const undoable = currentQuestionId !== undefined && editor.regeneratedIds.includes(currentQuestionId)
  const noticeForCurrent = regenNotice !== null && regenNotice.questionId === currentQuestionId ? regenNotice.kind : null
  const regenText = viText.editor.regenerate

  const undoRegenerated = () => {
    if (currentQuestionId === undefined) return

    if (applying) return

    editor.undoRegenerated(index, currentQuestionId)
    setRegenNotice({ kind: 'undone', questionId: currentQuestionId })
  }

  // Khung sửa (form theo loại game) nằm trên phần xem: sửa xong là phần xem bên dưới và danh sách câu cập nhật ngay.
  const preview = (
    <div className="space-y-6">
      {/* Vùng thông báo luôn có mặt (chỉ đổi chữ) để trình đọc màn hình đọc được thông báo mới. */}
      <div role="status" id="regenerate-notice" tabIndex={-1} className={undoable || noticeForCurrent === 'undone' ? undefined : 'sr-only'}>
        {undoable || noticeForCurrent === 'undone' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-brand/30 bg-brand-soft/40 p-4">
            <div className="space-y-1 text-base">
              {noticeForCurrent === 'undone' ? (
                <p className="font-bold">{regenText.undone}</p>
              ) : noticeForCurrent === 'applied' ? (
                <>
                  <p className="font-bold">{regenText.success}</p>
                  {editor.autosave === 'saved' ? null : <p>{regenText.appliedNote}</p>}
                </>
              ) : (
                <p>{regenText.undoable}</p>
              )}
            </div>
            {undoable ? (
              <div className="text-right">
                <button
                  type="button"
                  aria-disabled={applying ? true : undefined}
                  aria-describedby={applying ? 'regenerate-undo-hint' : undefined}
                  onClick={undoRegenerated}
                  className={[buttonClass('secondary'), applying ? 'cursor-not-allowed opacity-60' : ''].filter(Boolean).join(' ')}
                >
                  {regenText.undo}
                </button>
                {applying ? (
                  <p id="regenerate-undo-hint" className="mt-1 text-sm text-ink-soft">
                    {regenText.applyingHint}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {/* Chỉ báo khi ĐỔI CÂU, không đọc lại nội dung mỗi lần gõ. Nằm ở khung sửa vì trên điện thoại chọn câu là chuyển sang khung này. */}
      <p role="status" className="sr-only">
        {current ? `${text.questionLabel} ${index + 1}` : ''}
      </p>
      {current ? (
        // Phần form vẽ thứ bé sẽ thấy (mặt úp thẻ Lật thẻ) theo cùng thế giới với xem trước.
        <PresentationProvider presentation={formPresentation}>
        <QuestionEditor
          // Khóa theo mã câu (không theo vị trí): đổi thứ tự trên dải phim không dựng lại form và không mất chữ đang gõ.
          key={`${draft.questions[index].id}-${editor.revision}`}
          gameType={draft.gameType}
          question={draft.questions[index]}
          number={index + 1}
          tab={questionTab}
          onTabChange={setQuestionTab}
          issues={(publishIssueQuestion === currentQuestionId ? readinessByQuestion : issuesByQuestion).get(index) ?? []}
          onUpdate={(update) => {
            // Sửa tiếp thì thông báo "Đã khôi phục câu cũ." hết đúng nghĩa.
            setRegenNotice((notice) => (notice?.kind === 'undone' ? null : notice))
            editor.updateQuestion(index, draft.questions[index].id, update)
          }}
          settingsAction={
            <NarrationPreviewControl
              key={`${game.gameId}-${draft.questions[index].id}`}
              gameId={game.gameId}
              questionId={draft.questions[index].id}
              audioText={draft.questions[index].audioText}
              subject={draft.metadata.subject}
              onAudioReady={setQuestionNarration}
              hasSourceAudio={hasSourceAudio(draft.questions[index].audioUrl)}
              saved={editor.savedQuestionIds.has(draft.questions[index].id) && editor.autosave === 'saved'}
            />
          }
          headerAction={
            <RegenerateQuestionControls
              gameId={game.gameId}
              gameType={draft.gameType}
              index={index}
              questionId={draft.questions[index].id}
              saved={editor.savedQuestionIds.has(draft.questions[index].id)}
              sourceStale={editor.isRegenerationSourceStale(index)}
              getQuestion={(position, questionId) => (draft.questions[position]?.id === questionId ? draft.questions[position] : undefined)}
              applyRegenerated={editor.applyRegenerated}
              restorePending={Boolean(editor.pendingRestore)}
              onApplied={(questionId) => setRegenNotice({ kind: 'applied', questionId })}
            />
          }
        />
        </PresentationProvider>
      ) : null}
    </div>
  )

  const readiness = (
    <PublishReadiness
      issues={editor.readinessIssues}
      questionCount={items.length}
      onSelectQuestion={(next, issue) => {
        setReadinessOpen(false)
        focusQuestion(next, true, issue)
      }}
      onSelectGameInfo={(issue) => {
        setReadinessOpen(false)
        focusGameField(issue.field)
      }}
    />
  )
  const see = (
    <div className="space-y-4">
      {isDesktop ? readiness : null}
      <PreviewLauncher
        gameType={draft.gameType}
        question={draft.questions[index]}
        title={title}
        index={index}
        total={items.length}
        gradeLevel={draft.metadata.gradeLevel}
        subject={draft.metadata.subject}
        topic={draft.metadata.topic}
        hasIssues={issuesByQuestion.has(index)}
        showThumbnail={isDesktop || pane === 'see'}
        presentation={draft.metadata.presentation}
        seed={draft.metadata.title}
        key={currentQuestionId}
      />
      <AssistantLauncher id="assistant-launcher" open={assistantOpen} onOpen={() => setAssistantOpen(true)} />
    </div>
  )

  const assistant = (
    <AssistantDrawer open={assistantOpen && !playing} returnFocusId="assistant-launcher" onClose={() => setAssistantOpen(false)}>
      <ReviseChatPanel
        gameId={game.gameId}
        // AI sửa từ bản đã lưu trên máy chủ: bản đang sửa phải hợp lệ và lưu xong thì kết quả mới không làm mất sửa tay.
        blockedReason={editor.liveIssues.length > 0 ? reviseText.fixFirst : editor.dirty || editor.autosave !== 'saved' ? reviseText.waitSave : null}
        onSending={() => {
          sentDraft.current = draftRef.current
        }}
        onRevised={(revised) => {
          if (isCpfGameResponse(revised)) return reviseText.errorFallback
          if (!deepEqual(draftRef.current, sentDraft.current)) {
            setReviseNotice(reviseText.editedMeanwhile)
            return reviseText.editedMeanwhile
          }
          editor.applyChatRevision(toContent(revised))
          setReviseNotice(reviseText.applied)
        }}
        actions={
          <>
            {editor.canUndoChatRevision ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  editor.undoChatRevision()
                  setReviseNotice(reviseText.undone)
                }}
              >
                {reviseText.undo}
              </Button>
            ) : null}
            <p role="status" className="text-sm text-ink-soft">
              {reviseNotice}
            </p>
          </>
        }
      />
    </AssistantDrawer>
  )

  return (
    <PendingEditsContext.Provider value={pendingApi}>
    <VoiceContext.Provider value={voiceApi}>
    <GameDefaultsContext.Provider value={gameDefaults}>
    <div className="space-y-4 sm:space-y-6">
      {guideStep === 'COMPLETE' && !editor.publishResult ? (
        <section aria-label="Hoàn tất hướng dẫn" role="status" className="rounded-card border border-line bg-surface p-4 shadow-card">
          <h2 id="onboarding-completed" tabIndex={-1} className="text-lg font-extrabold">Trò chơi đầu tiên đã được lưu</h2>
          <p className="mt-1 text-sm text-ink-soft">Khi đã kiểm tra nội dung, chọn Xuất bản để lấy link hoặc mã QR cho học sinh.</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link className="inline-flex min-h-11 items-center font-bold underline" to={ROUTES.dashboard}>Về Dashboard</Link>
            <Button type="button" variant="secondary" onClick={() => {
              const publishButton = document.getElementById('publish-button')
              publishButton?.scrollIntoView({ block: 'center' })
              publishButton?.focus()
            }}>Xem cách chia sẻ</Button>
          </div>
        </section>
      ) : null}
      <EditorTopBar
        title={title}
        titleValue={draft.metadata.title}
        titleError={gameFieldError(editor.issues, 'metadata.title')}
        titleDisabled={Boolean(editor.pendingRestore)}
        onTitleChange={editor.setTitle}
        settingsSummary={gameDefaults.timeLimitSeconds !== undefined && gameDefaults.points !== undefined
          ? text.settingsSummary(gameDefaults.timeLimitSeconds, gameDefaults.points) : text.settingsFallback}
        settingsOpen={settingsOpen}
        settingsId="game-settings"
        onToggleSettings={() => setSettingsOpen((open) => !open)}
        readyCount={items.length - readinessByQuestion.size + (readinessByQuestion.has(null) ? 1 : 0)}
        gameReady={!readinessByQuestion.has(null)}
        subject={game.metadata.subject}
        gradeLevel={game.metadata.gradeLevel}
        gameType={game.gameType}
        questionCount={items.length}
        gameStatus={game.status}
        isPublished={isPublished}
        autosave={editor.autosave}
        issueCount={editor.liveIssues.length}
        applying={applying}
        publishing={editor.publishing}
        saving={editor.saving}
        playing={playing}
        canRetry={!conflict}
        manualSaveRequired={editor.manualSaveRequired}
        showSaveDraft={guideStep === 'SAVE'}
        onSaveDraft={handleSave}
        onViewIssues={handleSave}
        onRetry={handleSave}
        onPublish={handlePublish}
        extraActions={
          <details className="relative">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-xl border-2 border-line bg-surface px-3 font-bold [&::-webkit-details-marker]:hidden">Thao tác khác</summary>
            <div className="absolute right-0 z-30 mt-2 w-max max-w-[min(20rem,80vw)] rounded-xl border border-line bg-surface p-2 shadow-card">
                <RegenerateGameButton gameId={game.gameId} gameType={game.gameType}
                  disabled={applying || editor.saving || editor.dirty || Boolean(editor.pendingRestore)}
                  onPreview={(preview) => {
                    if (isCpfGameResponse(preview) || preview.updatedAt !== game.updatedAt || !deepEqual(draftRef.current, draft)) return false
                    editor.applyRegeneratedGame(toContent(preview))
                    setSelected(0)
                    setRegenNotice(null)
                    setReviseNotice('AI đã làm lại trò chơi. Bạn có thể chơi thử trước khi lưu.')
                    return true
                  }}
                />
            </div>
          </details>
        }
        onPlayTest={startPlay}
      />
      {playing ? null : assistant}

      {settingsOpen && !playing ? (
        <GameInfoForm
          id="game-settings"
          metadata={draft.metadata}
          issues={editor.issues}
          disabled={Boolean(editor.pendingRestore)}
          onTopicChange={editor.setTopic}
          defaults={gameDefaults}
          onDefaultChange={editor.setGameDefault}
          actions={<PresentationControls
            gameType={draft.gameType} subject={draft.metadata.subject} title={title} topic={draft.metadata.topic}
            seed={draft.metadata.title} presentation={draft.metadata.presentation} onPresentationChange={editor.setPresentation}
          />}
        />
      ) : null}

      {playing ? (
        <PlayTestBoundary onExit={exitPlay}>
          <Suspense
            fallback={
              <div role="status">
                <LoadingSpinner label={text.play.loading} />
              </div>
            }
          >
            <PlayTestPanel game={editor.draft} seed={game.gameId} gameId={game.gameId} questionNarrations={playableNarrations}
              savedQuestionIds={editor.autosave === 'saved' ? editor.savedQuestionIds : undefined} onExit={exitPlay}
              onAnswer={guideStep === 'PLAY' && !guide?.pending ? () => { void recordGuideProgress('PLAYED') } : undefined} />
          </Suspense>
        </PlayTestBoundary>
      ) : (
        <>
          {editor.pendingRestore ? (
            <DraftRestoreNotice
              draft={editor.pendingRestore}
              serverUpdatedAt={game.updatedAt}
              onRestore={() => {
                editor.restore()
                focusField('game-title')
              }}
              onDiscard={() => {
                editor.discardRestore()
                focusField('game-title')
              }}
            />
          ) : null}

          {playIssues.length > 0 ? (
            <ErrorNotice
              title={text.play.invalidTitle}
              message={text.play.invalidData}
              action={
                <ul className="list-disc space-y-1 pl-5 text-base">
                  {playIssues.map((issue) => (
                    <li key={`${issue.questionIndex}-${issue.field}-${issue.code}`}>{issue.message}</li>
                  ))}
                </ul>
              }
            />
          ) : null}

          {editor.issues.length > 0 ? (
            <ErrorNotice
              title={saveText.invalidTitle}
              message={editor.issueSummary ?? ''}
              action={
                <ul className="list-disc space-y-1 pl-5 text-base">
                  {editor.issues.map((issue) => (
                    <li key={`${issue.questionIndex}-${issue.field}-${issue.code}`}>{issue.message}</li>
                  ))}
                </ul>
              }
            />
          ) : null}

          {editor.publishIssues.length > 0 ? (
            <ErrorNotice
              title={publishText.errorTitle}
              message={editor.publishIssueSummary ?? publishText.invalid}
              action={
                <ul className="list-disc space-y-1 pl-5 text-base">
                  {editor.publishIssues.map((issue) => (
                    <li key={`${issue.questionIndex}-${issue.field}-${issue.code}`}>
                      {issue.message}{' '}
                      <button
                        type="button"
                        className="font-bold text-brand-strong underline"
                        onClick={() => (issue.questionIndex === null ? focusGameField(issue.field) : focusQuestion(issue.questionIndex, true, issue))}
                      >
                        {issue.questionIndex === null ? publishText.fixInfo : `${publishText.fixQuestion} ${issue.questionIndex + 1}`}
                      </button>
                    </li>
                  ))}
                </ul>
              }
            />
          ) : null}

          {editor.publishFailure && editor.publishFailure.kind !== 'canceled' ? (
            <ErrorNotice
              title={publishText.errorTitle}
              message={
                editor.publishFailure.kind === 'failed' || editor.publishFailure.kind === 'other' || editor.publishFailure.kind === 'invalid'
                  ? `${editor.publishFailure.message} ${publishText.keptNote}`
                  : editor.publishFailure.message
              }
              action={
                editor.publishFailure.kind === 'conflict' ? null : (
                  <Button type="button" onClick={handlePublish} disabled={applying || editor.saving}>
                    {publishText.retry}
                  </Button>
                )
              }
            />
          ) : null}

          {editor.saveError ? (
            <ErrorNotice
              title={saveText.saveErrorTitle}
              message={conflict ? saveText.conflict : `${editor.saveError.message} ${saveText.keptNote}`}
            />
          ) : null}

          <section id="question-strip" aria-labelledby="question-strip-title" className="flex flex-col gap-2 rounded-card bg-surface p-3 shadow-card sm:gap-4 sm:p-5 lg:flex-row lg:items-start">
            <div className="shrink-0 lg:w-36 lg:pt-2">
              <h2 id="question-strip-title" className="font-display text-lg font-extrabold">{text.stripTitle}</h2>
              <p className="text-sm text-ink-soft">{text.stripHint(items.length)}</p>
              <p role="status" className="sr-only">{moveNotice}</p>
            </div>
            <div className="min-w-0 flex-1">
              <QuestionList items={items} selectedIndex={index} onSelect={choose} onMove={editor.pendingRestore || applying ? undefined : moveQuestion} />
            </div>
          </section>

          {!isDesktop ? <Button type="button" variant="secondary" aria-haspopup="dialog" onClick={() => setReadinessOpen(true)}>
            {items.length - readinessByQuestion.size + (readinessByQuestion.has(null) ? 1 : 0)}/{items.length} câu sẵn sàng · Xem tình trạng
          </Button> : null}
          {!isDesktop && readinessOpen ? (
            <Dialog title="Sẵn sàng xuất bản?" hideTitle preserveScroll onEscape={() => setReadinessOpen(false)}>
              <Button type="button" variant="secondary" className="mb-2" onClick={() => setReadinessOpen(false)}>Đóng</Button>
              {readiness}
            </Dialog>
          ) : null}
          <EditorLayout
            pane={pane}
            onPaneChange={setPane}
            preview={preview}
            see={see}
          />
        </>
      )}
      {guide && !playing && !editor.pendingRestore && !editor.publishResult && !publishIssueQuestion &&
        (guideStep === 'PLAY' || guideStep === 'SAVE') && !playIssues.length && !editor.saveError && !editor.issues.length ? (
        <OnboardingSpotlight key={guideStep} targetId={guideStep === 'PLAY' ? 'play-test-button' : 'save-draft-button'}
          title={guideStep === 'PLAY' ? 'Bước 2/3 · Chơi thử' : 'Bước 3/3 · Lưu trò chơi'}
          description={guideStep === 'PLAY'
            ? 'Bấm Chơi thử và trả lời ít nhất một câu. Sau đó thoát màn chơi thử để quay lại bản nháp.'
            : 'Bấm Lưu bản nháp để giữ lại trò chơi. Thầy cô có thể xuất bản và chia sẻ sau khi đã kiểm tra nội dung.'}
          onLeave={guide.leave} retry={retryGuideProgress} />
      ) : null}
      {editor.publishResult ? <PublishDialog result={editor.publishResult} gameTitle={draft.metadata.title} gameType={draft.gameType} gradeLevel={draft.metadata.gradeLevel} hasUnsavedAfter={editor.dirty} onClose={closeSharePanel} /> : null}
    </div>
    </GameDefaultsContext.Provider>
    </VoiceContext.Provider>
    </PendingEditsContext.Provider>
  )
}

export default function WorkspaceEditor() {
  usePageTitle(text.kicker)
  const [params] = useSearchParams()
  const gameId = params.get('gameId')
  const query = useGame(gameId)

  if (!gameId) {
    return <EditorMessage title={text.noGameTitle} description={text.noGameDescription} />
  }

  if (query.isPending) return <EditorSkeleton />

  // Chỉ báo lỗi khi CHƯA có game để hiện: lần tải lại nền thất bại (đổi tab rồi quay lại, mất mạng thoáng qua) không được
  // thay game đang xem, và sau này là nội dung đang soạn dở, bằng một màn lỗi.
  if (query.data === undefined) {
    const parsed = parseApiError(query.error, text.loadErrorTitle)

    if (parsed.code === 'NOT_FOUND') {
      return <EditorMessage title={text.notFoundTitle} description={text.notFoundDescription} />
    }

    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{text.kicker}</h1>
        <ErrorNotice
          title={text.loadErrorTitle}
          message={parsed.message}
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              {parsed.code === 'FORBIDDEN' ? null : (
                <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
                  {text.retry}
                </Button>
              )}
              <ButtonLink to={ROUTES.workspace} variant="secondary">
                {text.backToGames}
              </ButtonLink>
            </div>
          }
        />
      </div>
    )
  }

  // `key` theo gameId: đổi sang game khác thì câu đang chọn và khung đang xem được đặt lại.
  if (isCpfGameResponse(query.data)) return <CpfWorkspace key={query.data.gameId} game={query.data} />

  return <EditorWorkspace key={query.data.gameId} game={query.data} />
}
