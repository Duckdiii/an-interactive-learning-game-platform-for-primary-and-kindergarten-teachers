import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Button from '../components/Button'
import ButtonLink from '../components/ButtonLink'
import ChalkBoard from '../components/classroom/ChalkBoard'
import CorkBoard from '../components/classroom/CorkBoard'
import PointerArea from '../components/classroom/PointerArea'
import { RoomFloor, WallDecor } from '../components/classroom/RoomDecor'
import StickyNote from '../components/classroom/StickyNote'
import { classroomArt } from '../components/classroom/textures'
import ErrorNotice from '../components/ui/ErrorNotice'
import { gradeLevelLabel, subjectLabel } from '../constants/labels'
import { viText } from '../constants/viText'
import { sortByUpdatedDesc, useGames } from '../hooks/useGames'
import { useClassrooms } from '../hooks/useClassrooms'
import { useLiveSessions, useReviewNeeded } from '../hooks/useHomeData'
import { usePageTitle } from '../hooks/usePageTitle'
import { useTeacherAddress } from '../hooks/useTeacherProfile'
import { ROUTES, presentPath } from '../routes/paths'
import type { LiveSession, ReviewNeeded } from '../services/home'
import type { GameSummary } from '../types/game-summary.types'
import OnboardingInvitation from '../components/onboarding/OnboardingInvitation'
import { parseApiError } from '../utils/apiError'
import { reviewSeedParams } from '../utils/generateRequest'
import { resultsLink } from '../utils/insights'
import { formatRelativeTime } from '../utils/relativeTime'
import { suggestTopics, topicToCreateLink } from '../utils/topicSuggestions'

// Số bản nháp tối đa trên bục giảng: đủ để chọn nhanh, không biến Trang chủ thành danh sách dài.
const RECENT_DRAFTS = 3
// Bảng ghim chỉ giữ vài tờ để cô nhìn một lượt là thấy việc cần làm.
const MAX_NOTES = 3
// "Sẵn sàng chiếu" và "Lớp của tôi" chỉ là lối tắt, xem đủ ở trang riêng.
const MAX_SHORTCUTS = 3
const COMPACT_TOPIC_COUNT = 2
const CLASSROOM_ENTRANCE_MS = 920

const createLink = (idea: string, extra: Record<string, string> = {}) =>
  `${ROUTES.createGame}?${new URLSearchParams({ idea, ...extra }).toString()}`

// Ba màu bìa vở xoay vòng, chỉ để dễ phân biệt, không mang nghĩa.
const NOTEBOOKS = ['notebook', 'notebook-green', 'notebook-coral']

// Chấm màu môn học dùng lại token từ index.css để giáo viên nhận nhanh môn trong "Sẵn sàng chiếu".
const SUBJECT_DOT: Record<string, string> = {
  MATH: 'bg-math-mark',
  VIETNAMESE: 'bg-viet-mark',
  ENGLISH: 'bg-eng-mark',
}

// Bảng màu thẻ tên lớp xoay vòng (dùng token đạt chuẩn tương phản WCAG trong index.css).
const CLASS_TAG_TONES = [
  { pill: 'border-math-mark/30 bg-math-soft text-math-ink hover:border-math-mark', dot: 'bg-math-mark' },
  { pill: 'border-viet-mark/30 bg-viet-soft text-viet-ink hover:border-viet-mark', dot: 'bg-viet-mark' },
  { pill: 'border-eng-mark/30 bg-eng-soft text-eng-ink hover:border-eng-mark', dot: 'bg-eng-mark' },
] as const

const textLinkClass =
  'inline-flex min-h-11 items-center font-bold text-brand-strong underline underline-offset-4 hover:text-brand xl:min-h-6 xl:text-xs'

const noteLinkClass =
  'inline-flex min-h-11 items-center font-bold underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-current xl:min-h-6 xl:text-xs'

function handleClassroomTouch(event: PointerEvent<HTMLDivElement>) {
  if (!event.isPrimary || event.pointerType !== 'touch' || !(event.target instanceof Element)) return

  const pressTarget = event.target.closest<HTMLElement>('.classroom-book-link, .classroom-press-target')
  if (event.type === 'pointerdown') {
    if (pressTarget) pressTarget.dataset.classroomPressed = ''
    return
  }

  if (pressTarget) delete pressTarget.dataset.classroomPressed
  if (event.type !== 'pointerup') return

  const decoration = event.target.closest<HTMLElement>('.classroom-notes > li')
    ?? event.target.closest('.classroom-chalk-tray')?.querySelector<HTMLElement>('.classroom-chalk')
  if (!decoration || decoration.dataset.classroomTapped !== undefined) return

  decoration.dataset.classroomTapped = ''
  void Promise.allSettled(decoration.getAnimations().map((animation) => animation.finished)).then(() => {
    delete decoration.dataset.classroomTapped
  })
}

export default function Dashboard() {
  usePageTitle(viText.home.kicker)
  const addressee = useTeacherAddress()
  const gamesQuery = useGames()
  const [ambientPaused, setAmbientPaused] = useState(false)
  const openedAt = useRef<number | null>(null)
  const dashboardRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    openedAt.current ??= performance.now()
  }, [])

  // Vở tải muộn dùng cùng mốc với bảng để lần tải lại dữ liệu không mở màn lần nữa.
  const syncNotebookEntrance = useCallback((notebook: HTMLLIElement | null) => {
    if (!notebook || openedAt.current === null) return
    const elapsed = performance.now() - openedAt.current
    if (elapsed >= CLASSROOM_ENTRANCE_MS) {
      notebook.style.animation = 'none'
    } else {
      notebook.style.setProperty('--notebook-elapsed', `${elapsed}ms`)
    }
  }, [])

  const sorted = useMemo(() => sortByUpdatedDesc(gamesQuery.data ?? []), [gamesQuery.data])
  const topics = useMemo(() => suggestTopics(sorted), [sorted])
  const drafts = sorted.filter((game) => game.status === 'DRAFT').slice(0, RECENT_DRAFTS)
  const published = sorted.filter((game) => game.status === 'PUBLISHED')

  // Trái: bảng, bục giảng và cây chỉ. Phải: bảng ghim và hai lối tắt. Hẹp hơn xl thì xếp chồng.
  return (
    <div
      ref={dashboardRef}
      className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_clamp(17rem,22vw,22rem)] xl:gap-5 2xl:grid-cols-[minmax(0,1fr)_clamp(19rem,22vw,24rem)] 2xl:gap-7"
      data-classroom-ambient-paused={ambientPaused || undefined}
      onPointerDown={handleClassroomTouch}
      onPointerUp={handleClassroomTouch}
      onPointerCancel={handleClassroomTouch}
    >
      <div className="relative min-w-0 xl:pl-18 2xl:pl-22">
      <RoomFloor />
      <WallDecor paused={ambientPaused} />
      <PointerArea scopeRef={dashboardRef}>
        <Board addressee={addressee} topics={topics} />

        <OnboardingInvitation />
        <section aria-labelledby="drafts-title" className="mt-4 xl:mt-1.5">
          <div className="mb-2 flex items-baseline justify-between gap-3 xl:mb-1">
            <h2 id="drafts-title" className="font-display text-2xl font-extrabold text-ink xl:text-xl">
              {viText.home.draftsTitle}
            </h2>
            <Link to={`${ROUTES.workspace}?status=DRAFT`} className={textLinkClass}>
              {viText.home.seeAll}
            </Link>
          </div>

          {gamesQuery.isPending ? <HomeSkeleton /> : null}

          {gamesQuery.isError ? (
            <ErrorNotice
              title={viText.home.errorTitle}
              message={parseApiError(gamesQuery.error, viText.home.errorFallback).message}
              action={
                <Button variant="secondary" onClick={() => gamesQuery.refetch()}>
                  {viText.home.retry}
                </Button>
              }
            />
          ) : null}

          {gamesQuery.data && drafts.length === 0 ? (
            <p className="pb-3 text-base font-semibold text-ink-soft">{viText.home.draftsEmpty}</p>
          ) : null}

          {gamesQuery.data ? (
            <ul className="relative z-10 grid grid-cols-2 items-end gap-3 px-2 sm:grid-cols-4 xl:gap-2.5">
              {drafts.map((game, index) => (
                <DraftItem key={game.gameId} game={game} cover={NOTEBOOKS[index % NOTEBOOKS.length]} syncEntrance={syncNotebookEntrance} />
              ))}
              <li className="mx-auto w-full max-w-44 xl:max-w-[7.25rem]">
                <Link
                  to={ROUTES.createGame}
                  aria-label={viText.home.newGameLabel}
                  className="classroom-draft-link classroom-press-target group flex flex-col items-center rounded-card font-display text-lg font-extrabold text-wood-dark xl:text-base"
                >
                  <img src={classroomArt('chalk-box')} alt="" className="shadow-object -mb-13 w-3/5 transition-transform group-hover:-translate-y-1 motion-reduce:transition-none xl:-mb-8" />
                  <img src={classroomArt('teacher-desk')} alt="" className="shadow-object -mb-[12.5%] w-full" />
                  <span className="relative flex h-10 items-center xl:h-8">
                    <span className="classroom-press rounded-full bg-surface px-4 py-1 shadow-card xl:px-3 xl:py-0.5">{viText.home.newGame}</span>
                  </span>
                </Link>
              </li>
            </ul>
          ) : null}
        </section>

        <span className={`shadow-ground hidden xl:block ${gamesQuery.data ? '-mt-7' : ''}`}>
          <img src={classroomArt('podium')} alt="" className="block h-14 w-full" />
        </span>
      </PointerArea>
      </div>

      <div className="min-w-0 space-y-6 xl:space-y-2">
        <button
          type="button"
          onClick={() => setAmbientPaused(!ambientPaused)}
          className="absolute right-10 top-0.5 z-10 hidden min-h-11 items-center rounded-xl px-3 text-xs font-bold text-ink-soft hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-strong lg:inline-flex xl:right-7 xl:min-h-7 2xl:right-10"
        >
          {ambientPaused ? viText.home.resumeAmbient : viText.home.pauseAmbient}
        </button>
        <PinBoard latestPublished={published[0]} gamesSettled={gamesQuery.isSuccess} />
        <ReadyToPresent games={published.slice(0, MAX_SHORTCUTS)} status={gamesQuery.status} />
        <MyClasses />
      </div>
    </div>
  )
}

// Bảng phấn chào giáo viên và dẫn tới trang tạo game.
function Board({ addressee, topics }: { addressee: string; topics: ReturnType<typeof suggestTopics> }) {
  const [showAllTopics, setShowAllTopics] = useState(false)
  const salutation = addressee ? `${viText.home.greeting} ${addressee}` : viText.home.greetingGeneric
  const greeting = `${salutation}, ${viText.home.greetingQuestion}`
  const topicItem = (topic: (typeof topics)[number], className?: string) => (
    <li key={topic.id} className={className}>
      <Link
        to={topicToCreateLink(ROUTES.createGame, topic)}
        className="inline-flex min-h-11 items-center rounded-full border-2 border-dashed border-chalk/50 px-4 text-sm font-extrabold text-chalk transition hover:border-chalk hover:bg-chalk/10 focus-visible:outline-2 focus-visible:outline-chalk motion-reduce:transition-none xl:min-h-8 xl:px-3 xl:text-xs"
      >
        {subjectLabel(topic.subject)} · {gradeLevelLabel(topic.gradeLevel)} · {topic.title}
      </Link>
    </li>
  )

  return (
    <ChalkBoard labelledBy="home-title">
      <h1 id="home-title" aria-label={greeting} className="text-balance font-display text-3xl font-extrabold leading-tight sm:text-4xl xl:text-[1.7rem]">
        {greeting.split(' ').map((word, index) => (
          <span key={`${index}-${word}`} aria-hidden="true">
            {index > 0 ? ' ' : ''}
            <span className="classroom-chalk-word inline-block max-w-full [overflow-wrap:anywhere]" style={{ animationDelay: `${80 + index * 82}ms` }}>
              {word}
            </span>
          </span>
        ))}
      </h1>
      <p className="mb-5 mt-2 text-base font-semibold text-chalk sm:text-lg xl:mb-2.5 xl:mt-1 xl:text-sm">{viText.home.subtitle}</p>

      <div className="flex flex-wrap gap-3 xl:gap-2.5">
        <ButtonLink to={ROUTES.createGame} variant="accent" size="lg" className="classroom-press-target classroom-raised-action xl:min-h-10 xl:px-4 xl:py-2 xl:text-sm">
          <span className="classroom-press">{viText.home.createAction}</span>
        </ButtonLink>
        <ButtonLink to={ROUTES.workspace} variant="secondary" size="lg" className="classroom-press-target classroom-raised-action xl:min-h-10 xl:px-4 xl:py-2 xl:text-sm">
          <span className="classroom-press">{viText.home.liveShowGame}</span>
        </ButtonLink>
      </div>

      <ul id="home-topics" aria-label={viText.home.topicsLabel} className="mt-4 flex flex-wrap gap-2 sm:mt-5 xl:mt-2.5 xl:gap-1.5">
        {topics.slice(0, COMPACT_TOPIC_COUNT).map((topic) => topicItem(topic))}
        {topics.length > COMPACT_TOPIC_COUNT ? (
          <li className="sm:hidden">
            <button
              type="button"
              aria-controls="home-topics"
              aria-expanded={showAllTopics}
              onClick={() => setShowAllTopics(!showAllTopics)}
              className="min-h-11 rounded-md px-2 text-sm font-bold text-chalk underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-chalk"
            >
              {showAllTopics ? viText.home.hideTopics : viText.home.moreTopics}
            </button>
          </li>
        ) : null}
        {topics.slice(COMPACT_TOPIC_COUNT).map((topic) => topicItem(topic, !showAllTopics ? 'hidden sm:block' : undefined))}
        <li>
          <Link
            to={`${ROUTES.createGame}?random=1`}
            className="classroom-press-target classroom-random-action inline-flex min-h-11 items-center rounded-full border-2 border-dashed border-sun px-4 text-sm font-extrabold text-chalk transition hover:bg-sun/15 focus-visible:outline-2 focus-visible:outline-sun motion-reduce:transition-none xl:min-h-8 xl:px-3 xl:text-xs"
          >
            <span className="classroom-press inline-flex items-center gap-1.5">
              <span aria-hidden="true">🎲</span>
              <span>{viText.home.createRandom}</span>
            </span>
          </Link>
        </li>
      </ul>
    </ChalkBoard>
  )
}

function liveDetail(session: LiveSession) {
  const parts = [viText.home.liveStatus[session.status], `${session.participantCount} ${viText.home.liveKids}`]
  if (session.currentQuestionIndex !== null) {
    const current = session.currentQuestionIndex + 1
    const total = session.questionCount
    parts.push(`${viText.home.liveQuestion} ${total ? `${current}/${total}` : current}`)
  }

  return parts.join(' · ')
}

function LiveNote({ session }: { session: LiveSession }) {
  return (
    <StickyNote tone="yellow" label={viText.home.noteKind.playing} title={session.gameTitle}>
      <p className="text-sm font-bold">{liveDetail(session)}</p>
      {/* Chưa có màn phòng (P4/P5): nút khóa kèm chú thích thay vì dẫn tới trang chưa tồn tại. */}
      <div className="flex items-center gap-2">
        <Button disabled aria-label={`${viText.home.liveEnter}: ${session.gameTitle}`} aria-describedby={`live-soon-${session.sessionId}`}>
          {viText.home.liveEnter}
        </Button>
        <span id={`live-soon-${session.sessionId}`} className="text-xs font-bold">
          {viText.home.liveSoon}
        </span>
      </div>
    </StickyNote>
  )
}

function ReviewNote({ item }: { item: ReviewNeeded }) {
  const wrong = item.commonWrong?.label

  return (
    <StickyNote tone="pink" label={viText.home.noteKind.review} title={viText.home.reviewQuestion(item.questionText, item.gameTitle)}>
      <p className="text-sm font-bold xl:text-xs">
        {viText.home.reviewRate(Math.round(item.correctRate * 100))}
        {wrong ? ` · ${viText.home.reviewCommonWrong(wrong)}` : ''}
      </p>
      {/* Chỉ đưa tên game và mã câu vào địa chỉ; Backend tự lấy lỗi hay gặp qua `reviewFrom` (API-CONTRACT 2.8). */}
      <div className="flex flex-wrap gap-x-3">
        <Link
          to={createLink(`${viText.home.reviewIdeaPrefix}${item.gameTitle}`, reviewSeedParams(item.gameId, [item.questionId]))}
          className={noteLinkClass}
        >
          {viText.home.reviewCreate}
        </Link>
        <Link to={resultsLink(item.gameId)} aria-label={`${viText.home.reviewSeeResults}: ${item.gameTitle}`} className={noteLinkClass}>
          {viText.home.reviewSeeResults}
        </Link>
      </div>
    </StickyNote>
  )
}

function ResultNote({ game }: { game: GameSummary }) {
  return (
    <StickyNote tone="mint" label={viText.home.noteKind.result} title={game.title}>
      <p className="text-sm font-bold xl:text-xs">{viText.home.resultBody}</p>
      <Link to={resultsLink(game.gameId)} aria-label={`${viText.home.reviewSeeResults}: ${game.title}`} className={noteLinkClass}>
        {viText.home.reviewSeeResults}
      </Link>
    </StickyNote>
  )
}

// gamesSettled: chỉ nói "bảng trống" khi đã biết chắc chưa có game đăng (danh sách game tải xong, không lỗi).
function PinBoard({ latestPublished, gamesSettled }: { latestPublished: GameSummary | undefined; gamesSettled: boolean }) {
  const live = useLiveSessions()
  const review = useReviewNeeded()
  const notes = [
    ...(live.data?.items ?? []).map((session) => <LiveNote key={`live-${session.sessionId}`} session={session} />),
    ...(review.data?.items ?? []).map((item) => <ReviewNote key={`review-${item.questionId}`} item={item} />),
    ...(latestPublished ? [<ResultNote key={`result-${latestPublished.gameId}`} game={latestPublished} />] : []),
  ].slice(0, MAX_NOTES)
  const pending = live.isPending || review.isPending
  const failed = live.isError || review.isError

  return (
    <CorkBoard labelledBy="cork-title">
      <h2 id="cork-title" className="mb-3 font-display text-2xl font-extrabold sm:mb-5 xl:mb-1.5 xl:text-lg">
        {viText.home.corkTitle}
      </h2>
      {failed ? <ErrorNotice message={viText.home.sectionError} /> : null}
      {notes.length > 0 ? (
        <ul className="classroom-notes grid gap-6 pt-2 sm:grid-cols-3 xl:grid-cols-1 xl:gap-2 xl:pt-1">{notes}</ul>
      ) : null}
      {pending && notes.length === 0 ? (
        <div aria-hidden="true" className="h-24 animate-pulse rounded-2xl bg-surface/30 motion-reduce:animate-none" />
      ) : null}
      {!pending && !failed && gamesSettled && notes.length === 0 ? (
        <p className="rounded-2xl bg-surface/85 p-4 text-base font-semibold text-ink">{viText.home.corkEmpty}</p>
      ) : null}
    </CorkBoard>
  )
}

// Cuốn vở trên bục: tên ghi trên nhãn bìa, môn và khối ở dưới. Ô nhãn tính theo phần trăm của notebook.svg (240x300).
function DraftItem({
  game,
  cover,
  syncEntrance,
}: {
  game: GameSummary
  cover: string
  syncEntrance: (notebook: HTMLLIElement | null) => void
}) {
  const timeAgo = formatRelativeTime(game.updatedAt)

  return (
    <li ref={syncEntrance} className="classroom-notebook mx-auto w-full max-w-44 xl:max-w-[7.25rem]">
      <Link
        to={`${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(game.gameId)}`}
        title={game.title}
        className="classroom-draft-link classroom-book-link block rounded-card text-center"
      >
        <span className="classroom-book relative -mb-[10.42%] block">
          <span className="classroom-book-cover relative block">
            <img src={classroomArt(cover)} alt="" className="shadow-object w-full" />
            <span className="absolute left-[29%] top-[33%] flex h-[30%] w-[46%] items-center justify-center overflow-hidden px-1">
              <span className="line-clamp-3 break-words font-display text-sm font-extrabold leading-tight text-ink xl:text-[11px]">{game.title}</span>
            </span>
          </span>
        </span>
        <span className="relative flex h-10 flex-col justify-center rounded-xl bg-surface px-2 shadow-card xl:h-8 xl:px-1.5">
          <span className="block truncate text-xs font-bold text-ink xl:text-[11px]">
            {subjectLabel(game.subject)} · {gradeLevelLabel(game.gradeLevel)}
          </span>
          {timeAgo ? <span className="block truncate text-xs font-semibold text-ink-soft xl:text-[10px]">{timeAgo}</span> : null}
        </span>
      </Link>
    </li>
  )
}

function Panel({
  id,
  title,
  accent,
  icon,
  count,
  action,
  children,
}: {
  id: string
  title: string
  accent: 'brand' | 'sun'
  icon: ReactNode
  count?: number
  action?: ReactNode
  children: ReactNode
}) {
  const barClass = accent === 'brand'
    ? 'from-brand via-brand to-sun'
    : 'from-sun via-wood to-sun'
  const badgeClass = accent === 'brand'
    ? 'bg-brand-soft text-brand-strong'
    : 'bg-sun-soft text-sun-ink'

  return (
    <section
      aria-labelledby={id}
      className="relative overflow-hidden rounded-card border-2 border-wood/25 bg-surface p-4 pt-4.5 shadow-card xl:px-3 xl:pb-2 xl:pt-2.5"
    >
      <span aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${barClass}`} />
      <div className="mb-2 flex items-center justify-between gap-2 xl:mb-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg ${badgeClass}`}>
            {icon}
          </span>
          <h2 id={id} className="truncate font-display text-xl font-extrabold text-ink xl:text-base">
            {title}
          </h2>
          {count && count > 0 ? (
            <span aria-hidden="true" className={`rounded-full px-1.5 py-0.5 text-[11px] font-extrabold leading-none ${badgeClass}`}>
              {count}
            </span>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function ReadyToPresent({ games, status }: { games: GameSummary[]; status: 'pending' | 'error' | 'success' }) {
  const icon = (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
      <path d="M5.5 4.25a.75.75 0 0 1 1.13-.65l8.5 5a.75.75 0 0 1 0 1.3l-8.5 5A.75.75 0 0 1 5.5 14.25v-10Z" />
    </svg>
  )

  return (
    <Panel id="ready-title" title={viText.home.readyTitle} accent="brand" icon={icon} count={games.length}>
      {status === 'pending' ? <div aria-hidden="true" className="h-11 animate-pulse rounded-xl bg-ink/5 motion-reduce:animate-none" /> : null}
      {status === 'error' ? <p className="text-sm font-semibold text-ink-soft">{viText.home.sectionError}</p> : null}
      {status === 'success' && games.length === 0 ? <p className="text-sm font-semibold text-ink-soft">{viText.home.readyEmpty}</p> : null}
      <ul className="space-y-1">
        {games.map((game) => (
          <li
            key={game.gameId}
            className="flex items-center justify-between gap-2 rounded-xl border border-line/60 bg-paper/55 px-2.5 py-1.5 transition hover:border-brand/40 hover:bg-brand-soft/35 xl:px-2 xl:py-1"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                title={subjectLabel(game.subject)}
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${SUBJECT_DOT[game.subject] ?? 'bg-brand'}`}
              />
              <span title={game.title} className="min-w-0 truncate text-sm font-extrabold text-ink xl:text-xs">
                {game.title}
              </span>
            </span>
            <Link
              to={presentPath(game.gameId)}
              target="_blank"
              rel="noopener noreferrer"
              className="classroom-press-target inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-brand px-3 py-1 text-xs font-extrabold text-white shadow-[0_2px_0_var(--color-brand-base)] transition hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong motion-reduce:transition-none xl:min-h-6 xl:px-2.5 xl:py-0.5 xl:text-[11px]"
            >
              <span className="classroom-press inline-flex items-center gap-1">
                <span aria-hidden="true" className="text-[9px] leading-none">▶</span>
                {viText.gameCard.present}
              </span>
              <span className="sr-only">
                : {game.title} ({viText.gameCard.presentHint})
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function MyClasses() {
  const classrooms = useClassrooms()
  const items = classrooms.data ?? []
  const icon = (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="7.5" cy="7" r="2.5" />
      <path d="M3 15.5c0-2.2 2-3.5 4.5-3.5s4.5 1.3 4.5 3.5" />
      <circle cx="14" cy="8" r="2" />
      <path d="M13.5 12c1.8.2 3.5 1.2 3.5 3.2" />
    </svg>
  )

  return (
    <Panel
      id="classes-title"
      title={viText.home.classesTitle}
      accent="sun"
      icon={icon}
      count={items.length}
      action={
        <Link
          to={ROUTES.classrooms}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-extrabold text-brand-strong transition hover:border-brand/50 hover:bg-brand-soft motion-reduce:transition-none xl:min-h-6 xl:px-2 xl:text-[11px]"
        >
          {viText.home.classesManage}
          <span aria-hidden="true">→</span>
        </Link>
      }
    >
      {classrooms.isError ? <p className="text-sm font-semibold text-ink-soft">{viText.home.sectionError}</p> : null}
      {classrooms.isSuccess && items.length === 0 ? (
        <p className="text-sm font-semibold text-ink-soft">{viText.home.classesEmpty}</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="flex flex-wrap gap-2 xl:gap-1.5">
          {items.slice(0, MAX_SHORTCUTS).map((classroom, index) => {
            const tone = CLASS_TAG_TONES[index % CLASS_TAG_TONES.length]
            return (
              <li key={classroom.classroomId}>
                <Link
                  to={ROUTES.classrooms}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-sm font-extrabold shadow-[0_1px_0_rgb(var(--shade)/0.08)] transition hover:-translate-y-0.5 motion-reduce:transition-none xl:px-2.5 xl:py-0.5 xl:text-xs ${tone.pill}`}
                >
                  <span aria-hidden="true" className={`h-2 w-2 rounded-full ${tone.dot}`} />
                  {classroom.className}
                </Link>
              </li>
            )
          })}
        </ul>
      ) : null}
    </Panel>
  )
}

function HomeSkeleton() {
  return (
    <div role="status" aria-label={viText.home.loadingLabel} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map((item) => (
        <div key={item} className="h-20 animate-pulse rounded-card bg-ink/5 motion-reduce:animate-none" />
      ))}
      <span className="sr-only">{viText.home.loadingLabel}</span>
    </div>
  )
}
