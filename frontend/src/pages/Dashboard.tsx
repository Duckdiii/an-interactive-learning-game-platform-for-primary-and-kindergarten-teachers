import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import Button from '../components/Button'
import ButtonLink from '../components/ButtonLink'
import ChalkBoard from '../components/classroom/ChalkBoard'
import CorkBoard from '../components/classroom/CorkBoard'
import Shelf from '../components/classroom/Shelf'
import StickyNote from '../components/classroom/StickyNote'
import ErrorNotice from '../components/ui/ErrorNotice'
import { subjectTheme } from '../components/ui/subjectTheme'
import { gameTypeLabel, gradeLevelLabel, subjectLabel } from '../constants/labels'
import { viText } from '../constants/viText'
import { sortByUpdatedDesc, useGames } from '../hooks/useGames'
import { useAuth } from '../hooks/useAuth'
import { useLiveSessions, useReviewNeeded } from '../hooks/useHomeData'
import { usePageTitle } from '../hooks/usePageTitle'
import { ROUTES } from '../routes/paths'
import type { LiveSession, ReviewNeeded } from '../services/home'
import type { GameSummary } from '../types/game-summary.types'
import { parseApiError } from '../utils/apiError'
import { reviewSeedParams } from '../utils/generateRequest'
import { resultsLink } from '../utils/insights'
import { formatRelativeTime } from '../utils/relativeTime'
import { suggestTopics, topicToCreateLink } from '../utils/topicSuggestions'

// Số bản nháp tối đa trên kệ: đủ để chọn nhanh, không biến Trang chủ thành danh sách dài.
const RECENT_DRAFTS = 3
// Bảng ghim chỉ giữ vài tờ để cô nhìn một lượt là thấy việc cần làm.
const MAX_NOTES = 4

const createLink = (idea: string, extra: Record<string, string> = {}) =>
  `${ROUTES.createGame}?${new URLSearchParams({ idea, ...extra }).toString()}`

const noteLinkClass =
  'inline-flex min-h-11 items-center font-bold underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-current'

export default function Dashboard() {
  usePageTitle(viText.home.kicker)
  const { user } = useAuth()
  const gamesQuery = useGames()

  const sorted = useMemo(() => sortByUpdatedDesc(gamesQuery.data ?? []), [gamesQuery.data])
  const topics = useMemo(() => suggestTopics(sorted), [sorted])
  const drafts = sorted.filter((game) => game.status === 'DRAFT').slice(0, RECENT_DRAFTS)
  const latestPublished = sorted.find((game) => game.status === 'PUBLISHED')
  const firstName = user?.fullName?.trim().split(/\s+/).pop()

  return (
    <div className="space-y-8">
      <Board firstName={firstName} topics={topics} />
      <PinBoard latestPublished={latestPublished} gamesSettled={gamesQuery.isSuccess} />

      <Shelf labelledBy="drafts-title">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="drafts-title" className="font-display text-2xl font-extrabold text-ink">
            {viText.home.draftsTitle}
          </h2>
          <Link
            to={`${ROUTES.workspace}?status=DRAFT`}
            className="inline-flex min-h-11 items-center font-bold text-brand-strong underline underline-offset-4 hover:text-brand"
          >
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
          <ul className="grid gap-4 pb-2 md:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_7rem]">
            {drafts.map((game) => (
              <DraftItem key={game.gameId} game={game} />
            ))}
            <li>
              <Link
                to={ROUTES.createGame}
                aria-label={viText.home.newGameLabel}
                className="flex h-full min-h-24 items-center justify-center rounded-card border-2 border-dashed border-wood/60 font-display text-lg font-extrabold text-wood-dark transition hover:border-wood hover:bg-surface/60 motion-reduce:transition-none"
              >
                {viText.home.newGame}
              </Link>
            </li>
          </ul>
        ) : null}
      </Shelf>
    </div>
  )
}

// Việc tạo game nằm ở trang riêng (/games/new); bảng phấn chỉ chào và đưa cô tới đó.
function Board({ firstName, topics }: { firstName: string | undefined; topics: ReturnType<typeof suggestTopics> }) {
  return (
    <ChalkBoard labelledBy="home-title">
      <h1 id="home-title" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
        {viText.home.greeting}
        {firstName ? ` ${firstName}` : ''}, {viText.home.greetingQuestion}
      </h1>
      <p className="mb-5 mt-2 text-base font-semibold text-chalk sm:text-lg">{viText.home.subtitle}</p>

      <div className="flex flex-wrap gap-3">
        <ButtonLink to={ROUTES.createGame} variant="accent" size="lg">
          {viText.home.createAction}
        </ButtonLink>
        <ButtonLink to={ROUTES.workspace} variant="secondary" size="lg">
          {viText.home.liveShowGame}
        </ButtonLink>
      </div>

      <ul aria-label={viText.home.topicsLabel} className="mt-5 flex flex-wrap gap-2">
        {topics.map((topic) => (
          <li key={topic.id}>
            <Link
              to={topicToCreateLink(ROUTES.createGame, topic)}
              className="inline-flex min-h-11 items-center rounded-full border-2 border-dashed border-chalk/50 px-4 text-sm font-extrabold text-chalk transition hover:border-chalk hover:bg-chalk/10 focus-visible:outline-2 focus-visible:outline-chalk motion-reduce:transition-none"
            >
              {subjectLabel(topic.subject)} · {gradeLevelLabel(topic.gradeLevel)} · {topic.title}
            </Link>
          </li>
        ))}
        <li>
          <Link
            to={`${ROUTES.createGame}?random=1`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-dashed border-sun px-4 text-sm font-extrabold text-chalk transition hover:bg-sun/15 focus-visible:outline-2 focus-visible:outline-sun motion-reduce:transition-none"
          >
            <span aria-hidden="true">🎲</span>
            <span>{viText.home.createRandom}</span>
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
      <p className="text-sm font-bold">
        {viText.home.reviewRate(Math.round(item.correctRate * 100))}
        {wrong ? ` · ${viText.home.reviewCommonWrong(wrong)}` : ''}
      </p>
      {/* Chỉ đưa tên game và mã câu vào địa chỉ; Backend tự lấy lỗi hay gặp qua `reviewFrom` (API-CONTRACT 2.8). */}
      <div className="flex flex-wrap gap-x-4">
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
      <p className="text-sm font-bold">{viText.home.resultBody}</p>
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
      <h2 id="cork-title" className="mb-5 font-display text-2xl font-extrabold">
        {viText.home.corkTitle}
      </h2>
      {failed ? <ErrorNotice message={viText.home.sectionError} /> : null}
      {notes.length > 0 ? (
        <ul className="grid gap-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">{notes}</ul>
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

function DraftItem({ game }: { game: GameSummary }) {
  const theme = subjectTheme(game.subject)
  const timeAgo = formatRelativeTime(game.updatedAt)

  return (
    <li>
      <Link
        to={`${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(game.gameId)}`}
        className="group flex items-center gap-3.5 rounded-card border border-line/60 bg-surface p-3.5 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-brand/50 hover:shadow-card-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <span aria-hidden="true" className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl ${theme.cover} transition-transform group-hover:scale-105`}>
          <span
            className={`grid h-10 w-10 -rotate-6 place-items-center rounded-xl border-2 border-b-4 bg-surface font-display text-2xl font-extrabold ${theme.chipBorder} ${theme.mark}`}
          >
            {theme.tiles[0]}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg font-extrabold text-ink group-hover:text-brand-strong transition-colors">
            {game.title}
          </span>
          <span className="block truncate text-sm font-bold text-ink-soft">
            {subjectLabel(game.subject)} · {gradeLevelLabel(game.gradeLevel)} · {gameTypeLabel(game.gameType)}
          </span>
          {timeAgo ? (
            <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-ink-soft/75">
              <span>🕒</span>
              <span>{timeAgo}</span>
            </span>
          ) : null}
        </span>
        <span className="text-line group-hover:text-brand transition-colors text-lg font-bold pr-1">
          →
        </span>
      </Link>
    </li>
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
