import { useAddressed } from '../hooks/useAddressed'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/Button'
import OnboardingSpotlight from '../components/onboarding/OnboardingSpotlight'
import { useOnboarding } from '../components/onboarding/onboardingContext'
import CreateGamesProgress from '../components/create/CreateGamesProgress'
import CreateProgressPanel from '../components/create/CreateProgressPanel'
import GameTypeSuggestionStep from '../components/create/GameTypeSuggestionStep'
import VisualClozeSetupForm from '../components/create/VisualClozeSetupForm'
import OddOneOutSetupForm from '../components/create/OddOneOutSetupForm'
import type { VisualClozeImageOptionInput } from '../components/create/VisualClozeSetupForm'
import IdeaSuggestions from '../components/create/IdeaSuggestions'
import LessonContextPicker from '../components/create/LessonContextPicker'
import RequestChat from '../components/create/RequestChat'
import AssumptionsNotice from '../components/create/AssumptionsNotice'
import GradeMismatchNotice from '../components/create/GradeMismatchNotice'
import UnderstandingCard from '../components/create/UnderstandingCard'
import type { UnderstandingPanelSize } from '../components/create/UnderstandingCard'
import { useRequestChat } from '../hooks/useRequestChat'
import { useIsDesktop } from '../hooks/useIsDesktop'
import { composeIdea, oddOneOutModeFor } from '../utils/understandingIdea'
import { deduceThemeFromText } from '../utils/assetResolver'
import FileDropZone from '../components/ui/FileDropZone'
import FormField from '../components/ui/FormField'
import Icon from '../components/ui/Icon'
import { describedBy, inputClass, textareaClass } from '../components/ui/formStyles'
import { ideaGroupOf } from '../constants/createIdeas'
import type { Idea, IdeaGroup } from '../constants/createIdeas'
import {
  GRADE_LEVEL_VALUES,
  SUBJECT_VALUES,
  gradeLevelLabel,
  subjectLabel,
} from '../constants/labels'
import { viText } from '../constants/viText'
import { ROUTES } from '../routes/paths'
import { useCreateGames } from '../hooks/useCreateGames'
import { useGameTypeSuggestions } from '../hooks/useGameTypeSuggestions'
import { usePrepareLesson } from '../hooks/usePrepareLesson'
import { useLessonContext } from '../hooks/useLessonContext'
import { inferLessonContext } from '../utils/lessonContext'
import { useClassrooms } from '../hooks/useClassrooms'
import { useSavedSuggestions, useTeacherProfile } from '../hooks/useTeacherProfile'
import { usePageTitle } from '../hooks/usePageTitle'
import { parseApiError } from '../utils/apiError'
import { deferFocus, deferScrollTopAndFocus } from '../utils/deferFocus'
import {
  IDEA_MAX_LENGTH,
  buildGenerateRequest,
  checkGenerate,
  hasValidIdea,
  parseReviewFrom,
} from '../utils/generateRequest'
import { ideaPlaceholderFor } from '../utils/ideaPlaceholder'
import { LESSON_FILE_MAX_BYTES, checkLessonFile } from '../utils/lessonFile'

type Mode = 'idea' | 'random'
// 'review': giáo viên xác nhận ý tưởng Gemini chuẩn bị từ file trước khi đề xuất kiểu chơi.
type Step = 'describe' | 'review' | 'chat' | 'suggest'
type FieldErrors = Partial<Record<'idea' | 'file', string>>

const DEFAULT_VOICE = { voiceRegion: 'NORTH', voiceGender: 'FEMALE' }
const GUIDE_IDEA = 'Tạo 5 câu trắc nghiệm Toán lớp 1 về phép cộng trong phạm vi 10'

// Gợi ý từ Trang chủ (?idea=...&grade=...&subject=...) điền sẵn ô mô tả; giá trị lạ bị bỏ qua.
const known = (value: string | null, allowed: ReadonlyArray<string>) =>
  value && allowed.includes(value) ? value : undefined

export default function CreateGamePage() {
  usePageTitle(viText.generator.title)
  const desktop = useIsDesktop()
  const text = useAddressed(viText.generator)
  const [params] = useSearchParams()
  const guide = useOnboarding()
  const guidedCreation = guide?.active && guide.progress?.step === 'CREATE'
  const [initialIdea] = useState(() => (params.get('idea') ?? '').slice(0, IDEA_MAX_LENGTH))
  const [idea, setIdea] = useState(initialIdea)
  // Game ôn tập từ kết quả lớp: chỉ mang mã game và mã câu, Backend tự lấy số liệu (không đưa dữ liệu học sinh qua địa chỉ).
  const [reviewFrom] = useState(() => parseReviewFrom(params.get('reviewGame'), params.get('reviewQ')))
  const profile = useTeacherProfile()
  const classrooms = useClassrooms()
  const savedTopics = useSavedSuggestions()
  const [classroomId, setClassroomId] = useState('')
  const selectedClassroom = classrooms.data?.find((classroom) => classroom.classroomId === classroomId)
  const lesson = useLessonContext(idea, {
    gradeLevel: known(params.get('grade'), GRADE_LEVEL_VALUES),
    subject: known(params.get('subject'), SUBJECT_VALUES),
  }, {
    gradeLevel: profile.data?.gradeLevel ?? undefined,
    subject: profile.data?.subject ?? undefined,
  }, selectedClassroom?.learningProfile?.gradeLevel ?? undefined)
  const [voiceOverride, setVoiceOverride] = useState<Partial<typeof DEFAULT_VOICE>>({})
  const voice = {
    voiceRegion: voiceOverride.voiceRegion ?? DEFAULT_VOICE.voiceRegion,
    voiceGender: voiceOverride.voiceGender ?? profile.data?.voice ?? DEFAULT_VOICE.voiceGender,
  }
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [step, setStep] = useState<Step>(() => (params.get('step') === 'suggest' && initialIdea ? 'suggest' : 'describe'))
  const [understandingSize, setUnderstandingSize] = useState<UnderstandingPanelSize>('split')
  const [mode, setMode] = useState<Mode>('idea')
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  const [guideGameId, setGuideGameId] = useState<string | null>(null)
  const [visualClozeSetupOpen, setVisualClozeSetupOpen] = useState(false)
  const [oddSetupOpen, setOddSetupOpen] = useState(false)
  const [oddOneOutMode, setOddOneOutMode] = useState<'TEXT' | 'IMAGE'>('TEXT')
  const [visualClozeMode, setVisualClozeMode] = useState<'TEXT' | 'IMAGE'>('TEXT')
  const [sceneImageUrl, setSceneImageUrl] = useState('')
  const [optionImages, setOptionImages] = useState<VisualClozeImageOptionInput[]>([
    { imageUrl: '', visualPrompt: '' },
    { imageUrl: '', visualPrompt: '' },
  ])
  const navigate = useNavigate()
  const creation = useCreateGames()
  const preparation = usePrepareLesson()
  const [preparedIdea, setPreparedIdea] = useState('')
  const [preparationMessage, setPreparationMessage] = useState('')
  const progressRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const wasCreating = useRef(false)
  // Mô tả và khối của lần tạo đang chạy, để màn tiến trình hiện (không đọc ref lúc vẽ).
  const [creatingInput, setCreatingInput] = useState({ idea: '', gradeLevel: '' })

  // Vừa tạo xong mà còn ở trang (lỗi một phần hoặc đã hủy): khối kết quả mới được vẽ lại sau màn tiến trình,
  // nên chờ nó có trong DOM rồi mới đưa tiêu điểm tới để người dùng bàn phím và trình đọc màn hình biết ngay.
  useEffect(() => {
    if (wasCreating.current && !creation.creating) progressRef.current?.focus()
    wasCreating.current = creation.creating
  }, [creation.creating])
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const suggestionsMutation = useGameTypeSuggestions()
  const requestSuggestion = suggestionsMutation.mutate
  const deepLinkStarted = useRef<URLSearchParams | null>(null)
  const lastInput = useRef({ idea: '', gradeLevel: '', subject: '' })
  const fromCard = useRef<{ questionCount?: number; timerEnabled?: boolean } | null>(null)
  const preparationController = useRef<AbortController | null>(null)
  const chat = useRequestChat({ subject: lesson.subject, gradeLevel: lesson.gradeLevel })
  // Cảnh báo "chọn môn và khối trước" tự ẩn khi cô đã chọn đủ (tính khi vẽ, không dùng effect).
  const ideaError = lesson.subject && lesson.gradeLevel && errors.idea === text.needLessonForChat ? undefined : errors.idea

  useEffect(() => () => preparationController.current?.abort(), [])

  // "Tạo ngẫu nhiên" ở Trang chủ dẫn tới đây: đưa tiêu điểm vào ô khối lớp, ô đầu tiên của luồng này.
  useEffect(() => {
    if (params.get('random')) document.getElementById('create-grade')?.focus()
  }, [params])

  useEffect(() => {
    if (params.get('step') === 'suggest' && initialIdea && deepLinkStarted.current !== params) {
      const grade = known(params.get('grade'), GRADE_LEVEL_VALUES)
      const subject = known(params.get('subject'), SUBJECT_VALUES)
      if (profile.isFetching && (!grade || !subject)) return
      deepLinkStarted.current = params
      fromCard.current = null
      lastInput.current = {
        idea: initialIdea.trim(),
        gradeLevel: grade ?? profile.data?.gradeLevel ?? '',
        subject: subject ?? profile.data?.subject ?? '',
      }
      requestSuggestion(lastInput.current)
    }
  }, [params, initialIdea, profile.isFetching, profile.data, requestSuggestion])

  // Đổi ý tưởng hoặc lựa chọn thì kết quả tạo trước đó không còn đúng nữa (game đã tạo vẫn còn trong danh sách, chỉ không dùng lại cho lần tạo mới).
  const touch = () => {
    preparationController.current?.abort()
    preparationController.current = null
    creation.reset()
    preparation.reset()
    setPreparedIdea('')
    setPreparationMessage('')
  }

  const group: IdeaGroup | '' = ideaGroupOf(lesson.gradeLevel)
  const ideaGradeDisplayLabel = lesson.gradeLevel ? gradeLevelLabel(lesson.gradeLevel) : undefined
  const ideaRef = useRef<HTMLTextAreaElement>(null)

  const changeGrade = (value: string) => {
    if (selectedClassroom?.learningProfile?.gradeLevel && selectedClassroom.learningProfile.gradeLevel !== value) {
      setClassroomId('')
    }
    lesson.setGradeLevel(value)
  }

  // Điền ý tưởng soạn sẵn rồi đưa tiêu điểm về ô để cô sửa tiếp; ô đã có chữ thì nối thêm, không xóa chữ cô đã gõ.
  const pickIdea = (picked: Idea) => {
    const line = `${picked.title}: ${picked.description}`
    setIdea((current) => (current.trim() ? `${current.trimEnd()}\n${line}` : line).slice(0, IDEA_MAX_LENGTH))
    setErrors((current) => ({ ...current, idea: undefined }))
    touch()
    ideaRef.current?.focus()
  }

  const randomBlocked = idea.trim() !== '' || file !== null

  const chooseFile = (chosen: File) => {
    const problem = checkLessonFile(chosen)

    if (problem) {
      setFile(null)
      setFileError(problem === 'badType' ? text.fileBadType : text.fileTooLarge)
      return
    }

    setFileError('')
    setFile(chosen)
    setErrors((current) => ({ ...current, idea: undefined }))
    touch()
  }

  const retrySuggestions = () => {
    requestSuggestions()
    // Nút "Thử lại" bị gỡ khỏi trang khi bắt đầu tải lại: đưa tiêu điểm về tiêu đề bước để không rơi về đầu trang.
    deferFocus(() => stepHeadingRef.current, { preventScroll: true })
  }

  const requestSuggestions = () => {
    suggestionsMutation.mutate(lastInput.current)
  }

  const proceedToSuggest = (finalIdea: string, nextMode: Mode) => {
    setMode(nextMode)
    setSelectedTypes([])
    fromCard.current = null
    lastInput.current = {
      idea: nextMode === 'random' ? '' : finalIdea.trim(),
      gradeLevel: lesson.gradeLevel,
      subject: lesson.subject,
    }
    setStep('suggest')
    requestSuggestions()
    deferScrollTopAndFocus(() => stepHeadingRef.current)
  }

  const submit = async (nextMode: Mode) => {
    // Keep a second form submission from aborting and replacing an in-flight lesson parse.
    if (preparationController.current !== null) return

    const problem = checkGenerate({ idea, hasFile: file !== null }, nextMode)
    const shortIdeaWithFile = nextMode === 'idea' && file !== null && idea.trim() !== '' && !hasValidIdea(idea)

    setErrors(problem || shortIdeaWithFile
      ? { idea: shortIdeaWithFile ? text.errorShortOptionalIdeaWithFile : text.errorNeedIdea }
      : {})
    touch()

    if (problem || shortIdeaWithFile) {
      deferFocus('create-idea')
      return
    }

    if (nextMode === 'random') {
      proceedToSuggest(idea, nextMode)
      return
    }

    if (file !== null) {
      if (!lesson.subject || !lesson.gradeLevel) {
        setPreparationMessage(text.needLessonForServer)
        deferFocus(!lesson.gradeLevel ? 'create-grade' : 'create-idea')
        return
      }
      const controller = new AbortController()
      preparationController.current = controller
      try {
        const prepared = await preparation.prepare({
          subject: lesson.subject,
          gradeLevel: lesson.gradeLevel,
          idea: hasValidIdea(idea) ? idea.trim() : undefined,
          file,
        }, controller.signal)
        if (controller.signal.aborted) return
        setMode('idea')
        setPreparedIdea(prepared.idea)
        setStep('review')
        deferScrollTopAndFocus(() => stepHeadingRef.current)
      } catch (error) {
        if (!controller.signal.aborted) setPreparationMessage(parseApiError(error, text.prepareLessonError).message)
      } finally {
        if (preparationController.current === controller) preparationController.current = null
      }
      return
    }

    // Trợ lý cần môn và khối để hiểu đúng bài (openapi: bắt buộc ở POST /games/understand).
    if (!lesson.subject || !lesson.gradeLevel) {
      setErrors({ idea: text.needLessonForChat })
      deferFocus(lesson.gradeLevel ? 'create-idea' : 'create-grade')
      return
    }

    // Mô tả là tin nhắn đầu tiên của cuộc trò chuyện; mỗi lần bấm là một cuộc mới.
    setMode('idea')
    setSelectedTypes([])
    chat.reset()
    chat.send(idea)
    setStep('chat')
    deferScrollTopAndFocus(() => stepHeadingRef.current)
  }

  // Mọi lời giáo viên đã nói, kể cả ở các lượt sau: đoạn văn hay yêu cầu có hình có thể nằm ở đó.
  const teacherSaid = () => [idea, ...chat.messages.filter((turn) => turn.role === 'TEACHER').map((turn) => turn.text)].join('\n\n')

  // Giáo viên xác nhận thẻ: ghép thẻ thành ý tưởng rồi tạo đúng kiểu chơi đang chọn trên thẻ.
  const confirmUnderstanding = () => {
    const card = chat.understanding
    if (!card) return
    lastInput.current = { idea: composeIdea(card, idea, teacherSaid()), gradeLevel: lesson.gradeLevel, subject: lesson.subject }
    setSelectedTypes([card.gameType])
    fromCard.current = { questionCount: card.questionCount, timerEnabled: card.timerEnabled }
    void createSelected([card.gameType])
  }

  const confirmPreparedIdea = () => {
    const confirmed = preparedIdea.trim()
    if (!hasValidIdea(confirmed) || confirmed.length > IDEA_MAX_LENGTH) {
      setPreparationMessage(text.preparedIdeaTooShort)
      return
    }
    setPreparationMessage('')
    setIdea(confirmed)
    proceedToSuggest(confirmed, 'idea')
  }

  const backToDescribe = () => {
    suggestionsMutation.reset()
    // Huỷ cả lượt chat đang chờ (nếu có): bấm "Để AI soạn giúp" lần sau là một cuộc trò chuyện mới.
    chat.reset()
    setStep('describe')
    touch()
    deferFocus('create-idea')
  }

  const openGuidedGame = async (gameId: string) => {
    const progress = await guide?.change('CREATED', gameId)
    const location = window.location
    if (progress?.step === 'PLAY' && progress.gameId === gameId &&
      location.pathname === ROUTES.createGame && new URLSearchParams(location.search).get('guide') === '1') {
      navigate(`${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(gameId)}&guide=1`)
    }
  }

  // Mỗi loại là một yêu cầu sinh game (F5 chỉ gửi một loại). Dựng từ ĐÚNG dữ liệu đã dùng để đề xuất (lastInput), không từ ô nhập hiện tại.
  // Loại đã tạo xong được useCreateGames nhớ nên bấm lại cũng không tạo trùng.
  const createSelected = async (types: ReadonlyArray<string>) => {
    const form = {
      subject: lastInput.current.subject,
      gradeLevel: lastInput.current.gradeLevel,
      idea: lastInput.current.idea,
      voiceRegion: voice.voiceRegion,
      voiceGender: voice.voiceGender,
      hasFile: file !== null,
      theme: deduceThemeFromText(lastInput.current.idea).theme,
      visualClozeMode,
      // Thẻ "hiểu ý" của trợ lý không có màn chọn chế độ: Mầm non chơi bằng hình.
      oddOneOutMode: fromCard.current ? oddOneOutModeFor(lastInput.current.gradeLevel, teacherSaid()) : oddOneOutMode,
      sceneImageUrl,
      optionImages,
      reviewFrom,
      classroomId: classroomId || undefined,
      // Số câu và công tắc đếm ngược chỉ đi theo thẻ "hiểu ý" của đúng lần xác nhận này.
      ...(fromCard.current ?? {}),
    }
    setCreatingInput({ idea: form.idea, gradeLevel: form.gradeLevel })
    const running = creation.create(types.map((type) => buildGenerateRequest(form, mode, type)))

    // Nút Tạo vừa biến mất (mất tiêu điểm): đưa tiêu điểm tới màn tiến trình để người dùng bàn phím tới ngay nút "Hủy tạo".
    deferFocus(() => panelRef.current)

    const outcome = await running

    if (outcome.status === 'done') {
      // Một game thì vào thẳng trình soạn thảo; nhiều game thì về "Trò chơi của tôi" kèm thông báo (các game có dấu "Mới").
      if (outcome.games.length === 1 && guidedCreation && guide) {
        const gameId = outcome.games[0].gameId
        setGuideGameId(gameId)
        await openGuidedGame(gameId)
      } else if (outcome.games.length === 1) navigate(`${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(outcome.games[0].gameId)}`)
      else navigate(ROUTES.workspace, { state: { created: outcome.games.length } })

      return
    }

    // Bấm lại kiểu đã lỗi không thể thử lại (không an toàn...): không có lượt chạy mới nên đưa tiêu điểm tới khối lỗi, nút không "im lặng".
    if (outcome.status === 'partial') deferFocus(() => progressRef.current)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit('idea')
  }

  const suggestions = suggestionsMutation.data ?? []
  const suggestContext =
    mode === 'random'
      ? text.suggestStepRandom
      : [lesson.subject && subjectLabel(lesson.subject), lesson.gradeLevel && gradeLevelLabel(lesson.gradeLevel), idea.trim()]
          .filter(Boolean)
          .join(' · ')
  const suggestionStatus =
    suggestionsMutation.status === 'error'
      ? 'error'
      : suggestionsMutation.status === 'success'
        ? 'success'
        : 'pending'

  if (creation.creating) {
    return (
      <CreateProgressPanel
        ref={panelRef}
        idea={creatingInput.idea}
        gradeLevel={creatingInput.gradeLevel}
        types={selectedTypes}
        onCancel={creation.cancel}
      />
    )
  }

  if (guide?.loading) return <p role="status">Đang tải hướng dẫn…</p>

  if (guidedCreation && guide) {
    const submitGuide = async (event: FormEvent) => {
      event.preventDefault()
      if (guide.pending) return
      if (guideGameId) {
        await openGuidedGame(guideGameId)
        return
      }
      if (!hasValidIdea(idea)) {
        setErrors({ idea: text.errorNeedIdea })
        return
      }
      fromCard.current = null
      lastInput.current = { idea: idea.trim(), subject: 'MATH', gradeLevel: 'GRADE_1' }
      setSelectedTypes(['QUIZ'])
      await createSelected(['QUIZ'])
    }

    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-2xl font-extrabold">Tạo trò chơi đầu tiên</h1>
        <form id="onboarding-create-target" onSubmit={(event) => void submitGuide(event)}
          className="space-y-3 rounded-card border border-line bg-surface p-3 shadow-card sm:p-5">
          <FormField id="onboarding-idea" label="Mô tả trò chơi" error={ideaError}>
            <textarea id="onboarding-idea" value={idea} disabled={Boolean(guideGameId)} rows={2}
              maxLength={IDEA_MAX_LENGTH} className={textareaClass(Boolean(ideaError))}
              aria-invalid={Boolean(ideaError)} aria-describedby={describedBy('onboarding-idea', { error: Boolean(ideaError) })}
              onChange={(event) => { setIdea(event.target.value); setErrors({}) }} />
          </FormField>
          <p className="text-sm text-ink-soft">Trắc nghiệm · Toán · Lớp 1</p>
          {guide.error && guideGameId ? <p role="alert" className="text-sm text-rose-800">Đã tạo trò chơi. Hãy thử lưu lại tiến độ hướng dẫn.</p> : null}
          {creation.failures.QUIZ ? <p role="alert" className="text-sm text-rose-800">{creation.failures.QUIZ.message}</p> : null}
          {creation.canceled ? <p role="status" className="text-sm text-ink-soft">Đã hủy tạo trò chơi. Bạn có thể thử lại.</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={Boolean(guideGameId)}
              onClick={() => { setIdea(GUIDE_IDEA); setErrors({}) }}>Dùng ví dụ</Button>
            <Button type="submit" disabled={guide.pending}>
              {guideGameId ? 'Thử lưu tiến độ' : 'Tạo trò chơi'}
            </Button>
          </div>
        </form>
        <OnboardingSpotlight key="create" targetId="onboarding-create-target" title="Bước 1/3 · Tạo trò chơi"
          description="Nhập một chủ đề Toán lớp 1 hoặc chọn Dùng ví dụ. Sau đó bấm Tạo trò chơi để mở bản nháp."
          onLeave={guide.leave} />
      </div>
    )
  }

  const understandingCard = step === 'chat' ? (
    <UnderstandingCard
      key="understanding"
      understanding={chat.understanding}
      timing={chat.timing}
      pending={chat.pending || creation.creating}
      awaitingAnswer={chat.question !== null}
      subject={lesson.subject}
      originalIdea={idea}
      size={understandingSize}
      onSizeChange={setUnderstandingSize}
      onChange={chat.editCard}
      onConfirm={confirmUnderstanding}
    />
  ) : null

  const chatContextBadge = [
    lesson.subject ? subjectLabel(lesson.subject) : '',
    lesson.gradeLevel ? gradeLevelLabel(lesson.gradeLevel) : '',
  ].filter(Boolean).join(' · ')

  const chatLayoutClass =
    understandingSize === 'split'
      ? 'lg:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] lg:items-stretch lg:h-[min(42rem,calc(100vh-12.5rem))]'
      : understandingSize === 'collapsed'
        ? 'mx-auto w-full max-w-4xl grid-cols-1'
        : 'grid-cols-1'

  return (
    <div className={`space-y-4 sm:space-y-6 ${step === 'chat' ? 'w-full' : 'mx-auto max-w-5xl'}`}>
      <header className="space-y-3">
        {step === 'describe' ? (
          <Link
            to={ROUTES.dashboard}
            aria-label={text.backHome}
            className="grid h-11 w-11 place-items-center rounded-full bg-surface text-2xl font-bold text-ink shadow-sm transition hover:bg-brand-soft"
          >
            <span aria-hidden="true">‹</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={backToDescribe}
            aria-label={text.backToDescribe}
            className="grid h-11 w-11 place-items-center rounded-full bg-surface text-2xl font-bold text-ink shadow-sm transition hover:bg-brand-soft"
          >
            <span aria-hidden="true">‹</span>
          </button>
        )}
        <ol
          aria-label={text.stepsLabel}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold sm:gap-x-3 sm:text-base"
        >
          <StepMarker
            number={1}
            label={text.stepDescribe}
            current={step === 'describe'}
            done={step !== 'describe'}
            onSelect={step !== 'describe' ? backToDescribe : undefined}
          />
          <li aria-hidden="true" className="hidden h-0.5 w-6 bg-ink/20 sm:block" />
          <StepMarker
            number={2}
            label={text.stepBeforeCreate}
            current={step !== 'describe' && !creation.creating}
            done={step !== 'describe' && creation.creating}
          />
          <li aria-hidden="true" className="hidden h-0.5 w-6 bg-ink/20 sm:block" />
          <StepMarker number={3} label={text.stepCompose} current={step !== 'describe' && creation.creating} done={false} />
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="create-step-title" ref={stepHeadingRef} tabIndex={-1} className="font-display text-3xl font-extrabold outline-none sm:text-4xl">
            {step === 'describe' ? text.heading : step === 'review' ? text.reviewPreparedTitle : step === 'chat' ? text.chatStepTitle : text.suggestStepTitle}
          </h1>
          {step === 'chat' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" onClick={backToDescribe}>
                {text.suggestBack}
              </Button>
              <AssumptionsNotice assumptions={chat.understanding?.assumptions ?? []} />
            </div>
          ) : null}
        </div>
      </header>

      {step === 'chat' ? (
        <GradeMismatchNotice
          ideaGrade={inferLessonContext(idea).gradeLevel}
          currentGrade={lesson.gradeLevel}
          onUseIdeaGrade={() => changeGrade(inferLessonContext(idea).gradeLevel)}
        />
      ) : null}

      <div
        key={step}
        className={`grid items-start gap-5 ${step !== 'describe' ? 'page-in' : ''} ${step === 'describe' ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : step === 'chat' ? chatLayoutClass : ''}`}
      >
        {!desktop || (step === 'chat' && understandingSize !== 'split') ? understandingCard : null}
        <div
          key="step-content"
          className={`min-w-0 ${step === 'chat' && understandingSize === 'split' ? 'lg:h-full lg:min-h-0' : 'space-y-6'} ${step === 'chat' && understandingSize === 'expanded' ? 'hidden' : ''}`}
        >
          {step === 'describe' ? (
            <form
              onSubmit={onSubmit}
              noValidate
              className="space-y-4 rounded-3xl border border-line bg-surface p-4 shadow-sm sm:space-y-5 sm:p-7"
            >
              <FormField
                id="create-idea"
                label={text.ideaLabel}
                hint={text.ideaHint}
                error={ideaError}
                aside={
                  <span className="text-sm font-medium text-ink-soft" aria-hidden="true">
                    {idea.length}/{IDEA_MAX_LENGTH}
                  </span>
                }
              >
                <textarea
                  id="create-idea"
                  ref={ideaRef}
                  value={idea}
                  maxLength={IDEA_MAX_LENGTH}
                  placeholder={ideaPlaceholderFor(lesson.gradeLevel, lesson.subject)}
                  onChange={(event) => {
                    setIdea(event.target.value)
                    setErrors((current) => ({ ...current, idea: undefined }))
                    touch()
                  }}
                  aria-invalid={ideaError ? true : undefined}
                  aria-describedby={describedBy('create-idea', { hint: true, error: Boolean(ideaError) })}
                  className={textareaClass(Boolean(ideaError))}
                />
              </FormField>

              {savedTopics.data?.length ? (
                <FormField id="create-saved-topic" label="Dùng chủ đề đã lưu">
                  <select id="create-saved-topic" className={inputClass()} value=""
                    onChange={(event) => {
                      const topic = savedTopics.data?.find((item) => item.id === event.target.value)?.topic
                      if (!topic) return
                      setIdea((current) => (current.trim() ? current.trimEnd() + '\n' + topic : topic).slice(0, IDEA_MAX_LENGTH))
                      setErrors((current) => ({ ...current, idea: undefined }))
                      touch()
                      ideaRef.current?.focus()
                    }}>
                    <option value="">Chọn chủ đề</option>
                    {savedTopics.data.map((item) => <option key={item.id} value={item.id}>{item.topic}</option>)}
                  </select>
                </FormField>
              ) : null}

              <details className="group rounded-2xl border-2 border-ink/10 px-4 py-1">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-base font-bold">
                  <span>{text.voiceSettingsTitle}</span>
                  <span className="ml-auto text-right text-sm font-semibold text-ink-soft">
                    {text.voiceGenders.find(([value]) => value === voice.voiceGender)?.[1]}
                    {' · '}
                    {text.voiceRegions.find(([value]) => value === voice.voiceRegion)?.[1]}
                  </span>
                  <Icon name="chevronDown" className="h-5 w-5 transition group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="grid gap-5 pb-4 pt-2 sm:grid-cols-2">
                  <FormField id="create-voice-region" label={text.voiceRegionLabel}>
                    <select
                      id="create-voice-region"
                      value={voice.voiceRegion}
                      onChange={(event) => setVoiceOverride((current) => ({ ...current, voiceRegion: event.target.value }))}
                      className={inputClass()}
                    >
                      {text.voiceRegions.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <FormField id="create-voice-gender" label={text.voiceGenderLabel}>
                    <select
                      id="create-voice-gender"
                      value={voice.voiceGender}
                      onChange={(event) => setVoiceOverride((current) => ({ ...current, voiceGender: event.target.value }))}
                      className={inputClass()}
                    >
                      {text.voiceGenders.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>
              </details>

              {classrooms.data?.length ? (
                <FormField id="create-classroom" label="Lớp học" hint="Chọn lớp để AI dùng thông tin chung của lớp khi tạo game.">
                  <select id="create-classroom" className={inputClass()} value={selectedClassroom?.classroomId ?? ''}
                    aria-describedby={describedBy('create-classroom', { hint: true })}
                    onChange={(event) => {
                      setClassroomId(event.target.value)
                      touch()
                    }}>
                    <option value="">Không chọn lớp</option>
                    {classrooms.data.map((item) => <option key={item.classroomId} value={item.classroomId}>{item.className}</option>)}
                  </select>
                </FormField>
              ) : null}
              <LessonContextPicker
                gradeLevel={lesson.gradeLevel}
                subject={lesson.subject}
                gradeIsGuess={lesson.gradeIsGuess}
                subjectIsGuess={lesson.subjectIsGuess}
                onGradeLevelChange={(value) => {
                  changeGrade(value)
                  touch()
                }}
                onSubjectChange={(value) => {
                  lesson.setSubject(value)
                  touch()
                }}
              />
              <div className="space-y-1">
                <FileDropZone
                  id="create-file"
                  file={file}
                  invalid={Boolean(fileError)}
                  describedBy={describedBy('create-file', { hint: true, error: Boolean(fileError) })}
                  onSelect={chooseFile}
                  onRemove={() => {
                    setFile(null)
                    touch()
                  }}
                />
                {!file ? (
                  <p id="create-file-hint" className="text-sm text-ink-soft">
                    {text.fileHint.replace('{n}', String(LESSON_FILE_MAX_BYTES / (1024 * 1024)))}
                  </p>
                ) : null}
                {fileError ? <p id="create-file-error" role="alert" className="text-sm font-semibold text-rose-800">{fileError}</p> : null}
              </div>

              {preparationMessage ? <p role="alert" className="text-sm font-semibold text-rose-800">{preparationMessage}</p> : null}

              <div className="space-y-2 border-t border-line pt-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <Button type="submit" size="lg" className="gap-2" disabled={preparation.preparing}>
                    <Icon name="sparkles" />
                    {preparation.preparing ? text.preparingLesson : text.submit}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="gap-2"
                    disabled={randomBlocked}
                    aria-describedby="create-random-hint"
                    onClick={() => submit('random')}
                  >
                    <Icon name="dice" />
                    {text.random}
                  </Button>
                </div>
                <p id="create-random-hint" className="text-sm text-ink-soft">
                  {randomBlocked ? text.randomBlockedHint : text.randomHint}
                </p>
                <p role="status" className="sr-only">
                  {preparation.preparing ? text.preparingLesson : null}
                </p>
              </div>

            </form>
          ) : step === 'review' ? (
            <section aria-labelledby="create-step-title" className="space-y-4 rounded-2xl border-2 border-brand/30 bg-brand-soft/40 p-4 sm:p-6">
              <p className="text-sm text-ink-soft">{text.reviewPreparedIntro}</p>
              <FormField id="prepared-lesson-idea" label={text.preparedIdeaLabel} error={preparationMessage || undefined}>
                <textarea
                  id="prepared-lesson-idea"
                  value={preparedIdea}
                  maxLength={IDEA_MAX_LENGTH}
                  onChange={(event) => {
                    setPreparedIdea(event.target.value)
                    setPreparationMessage('')
                  }}
                  aria-invalid={Boolean(preparationMessage) || undefined}
                  aria-describedby={describedBy('prepared-lesson-idea', { error: Boolean(preparationMessage) })}
                  className={textareaClass(Boolean(preparationMessage))}
                />
              </FormField>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="button" size="lg" onClick={confirmPreparedIdea} disabled={preparation.preparing}>
                  {text.confirmPreparedIdea}
                </Button>
                <Button type="button" variant="ghost" onClick={backToDescribe}>
                  {text.editLessonSource}
                </Button>
              </div>
            </section>
          ) : step === 'chat' ? (
            <RequestChat
              messages={chat.messages}
              question={chat.question}
              pending={chat.pending}
              error={chat.error}
              canSend={chat.canSend}
              contextBadge={chatContextBadge || undefined}
              onSend={chat.send}
              onRetry={chat.retry}
            />
          ) : (
            <GameTypeSuggestionStep
              // Mỗi lần đề xuất mới thì quay về 3 thẻ đầu.
              key={suggestionsMutation.submittedAt}
              status={suggestionStatus}
              suggestions={suggestions}
              subject={lesson.subject}
              context={suggestContext}
              errorMessage={
                suggestionsMutation.error
                  ? parseApiError(suggestionsMutation.error, text.suggestErrorFallback).message
                  : undefined
              }
              onUse={(type) => {
                setSelectedTypes([type])
                if (type === 'VISUAL_CLOZE') {
                  setVisualClozeSetupOpen(true)
                  setOddSetupOpen(false)
                  setVisualClozeMode('TEXT')
                } else if (type === 'ODD_ONE_OUT') {
                  setVisualClozeSetupOpen(false)
                  setOddSetupOpen(true)
                  // Mầm non chưa đọc được chữ nên mặc định chơi bằng hình.
                  setOddOneOutMode(lastInput.current.gradeLevel === 'KINDERGARTEN' ? 'IMAGE' : 'TEXT')
                } else {
                  setVisualClozeSetupOpen(false)
                  setOddSetupOpen(false)
                  void createSelected([type])
                }
              }}
              onBack={backToDescribe}
              onRetry={retrySuggestions}
            />
          )}

          {step === 'suggest' && visualClozeSetupOpen ? (
            <VisualClozeSetupForm
              mode={visualClozeMode}
              sceneImageUrl={sceneImageUrl}
              optionImages={optionImages}
              onModeChange={setVisualClozeMode}
              onSceneImageUrlChange={setSceneImageUrl}
              onOptionImagesChange={setOptionImages}
              onCreate={() => {
                setVisualClozeSetupOpen(false)
                void createSelected(['VISUAL_CLOZE'])
              }}
              onCancel={() => {
                setVisualClozeSetupOpen(false)
                setSelectedTypes([])
              }}
            />
          ) : null}

          {step === 'suggest' && oddSetupOpen ? <OddOneOutSetupForm mode={oddOneOutMode}
            onModeChange={setOddOneOutMode}
            onCreate={() => { setOddSetupOpen(false); void createSelected(['ODD_ONE_OUT']) }}
            onCancel={() => { setOddSetupOpen(false); setSelectedTypes([]) }} /> : null}

          {step !== 'describe' && step !== 'review' && !visualClozeSetupOpen && !oddSetupOpen ? (
            <CreateGamesProgress
              ref={progressRef}
              types={selectedTypes}
              creating={creation.creating}
              canceled={creation.canceled}
              created={creation.created}
              failures={creation.failures}
              onRetry={() => void createSelected(selectedTypes)}
              onCancel={creation.cancel}
            />
          ) : null}
        </div>

        {step === 'describe' ? (
          <IdeaSuggestions
            subject={lesson.subject}
            group={group}
            gradeDisplayLabel={ideaGradeDisplayLabel}
            onPick={pickIdea}
          />
        ) : null}
        {desktop && (step !== 'chat' || understandingSize === 'split') ? understandingCard : null}
      </div>
    </div>
  )
}

function StepMarker({
  number,
  label,
  current,
  done,
  onSelect,
}: {
  number: number
  label: string
  current: boolean
  done: boolean
  /** Có thì bước này bấm được để quay lại. */
  onSelect?: () => void
}) {
  const content = (
    <>
      <span
        aria-hidden="true"
        className={[
          'grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-extrabold sm:h-8 sm:w-8',
          current ? 'bg-brand text-white' : done ? 'bg-brand-soft text-brand-strong' : 'bg-ink/10 text-ink-soft',
        ].join(' ')}
      >
        {done ? <Icon name="check" className="h-4 w-4" /> : number}
      </span>
      <span className={current ? 'text-ink' : 'text-ink-soft'}>
        {label}
        {done ? <span className="sr-only"> ({viText.generator.stepDone})</span> : null}
      </span>
    </>
  )
  return (
    <li aria-current={current ? 'step' : undefined} className="flex items-center gap-2">
      {onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          className="flex min-h-11 items-center gap-2 rounded-full pr-2 underline-offset-4 hover:underline"
        >
          {content}
        </button>
      ) : (
        content
      )}
    </li>
  )
}
