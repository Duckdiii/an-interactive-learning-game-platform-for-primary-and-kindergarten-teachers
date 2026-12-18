import { useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../components/Button'
import ButtonLink from '../components/ButtonLink'
import { buttonClass } from '../components/buttonStyles'
import LoadingSpinner from '../components/LoadingSpinner'
import Card from '../components/ui/Card'
import ErrorNotice from '../components/ui/ErrorNotice'
import Icon from '../components/ui/Icon'
import JourneyMap from '../components/results/JourneyMap'
import LetterTiles from '../components/ui/LetterTiles'
import SubjectChip from '../components/ui/SubjectChip'
import { MIXED_TILES } from '../components/ui/tileSets'
import { gameTypeLabel, gradeLevelLabel } from '../constants/labels'
import { viText } from '../constants/viText'
import { sortByUpdatedDesc, useGames } from '../hooks/useGames'
import { useClassrooms } from '../hooks/useClassrooms'
import { useGameInsights, useQuestionInsights } from '../hooks/useHomeData'
import { usePageTitle } from '../hooks/usePageTitle'
import { ROUTES, presentPath } from '../routes/paths'
import type { GameInsights, InsightsRange, InsightsSessionType, QuestionInsight } from '../services/home'
import type { GameSummary } from '../types/game-summary.types'
import { parseApiError } from '../utils/apiError'
import { formatRelativeTime } from '../utils/relativeTime'
import { REVIEW_MAX_QUESTIONS, reviewSeedParams } from '../utils/generateRequest'
import {
  filterToSessionType,
  formatDecimalVi,
  joinOrdersVi,
  parseDateParam,
  parseIdParam,
  parseResultsFilter,
  resultsLink,
  reviewQuestions,
  toPercent,
} from '../utils/insights'
import type { ResultsFilter } from '../utils/insights'

const text = viText.results

const FILTERS: ReadonlyArray<{ value: ResultsFilter; label: string }> = [
  { value: 'ALL', label: text.filterAll },
  { value: 'SOLO', label: text.filterSolo },
  { value: 'TEAM', label: text.filterTeam },
  { value: 'DUEL', label: text.filterDuel },
  { value: 'SELF', label: text.filterSelf },
]

// Chỉ mang tên game và mã các câu cần ôn; Backend tự lấy lỗi hay gặp (`reviewFrom`, API-CONTRACT 2.8), nên không
// đưa câu trả lời của học sinh qua địa chỉ. `questions` đã là các câu cần ôn, tối đa REVIEW_MAX_QUESTIONS.
const reviewLink = (game: GameSummary, questions: ReadonlyArray<QuestionInsight>) =>
  `${ROUTES.createGame}?${new URLSearchParams({
    idea: `${viText.home.reviewIdeaPrefix}${game.title}`,
    grade: game.gradeLevel,
    subject: game.subject,
    ...reviewSeedParams(
      game.gameId,
      questions.map((question) => question.questionId),
    ),
  }).toString()}`

export default function ResultsPage() {
  usePageTitle(text.title)
  const [params] = useSearchParams()
  const gameId = params.get('gameId')

  return gameId ? <GameResults key={gameId} gameId={gameId} /> : <GamePicker />
}

function Pending() {
  return (
    <div role="status" className="py-6">
      <LoadingSpinner label={text.loadingLabel} />
    </div>
  )
}

function GamePicker() {
  const gamesQuery = useGames()
  const games = gamesQuery.data ?? []
  const published = sortByUpdatedDesc(games).filter((game) => game.status === 'PUBLISHED')
  const played = published
    .filter((game) => (game.playCount ?? 0) > 0)
    .sort((x, y) => (Date.parse(y.lastPlayedAt ?? '') || 0) - (Date.parse(x.lastPlayedAt ?? '') || 0))
  const others = published.filter((game) => !played.includes(game))

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-3xl font-extrabold">{text.title}</h1>
        <p className="mt-1 text-base font-semibold text-ink-soft">{text.pickerIntro}</p>
      </header>

      {gamesQuery.isPending ? <Pending /> : null}
      {gamesQuery.isError ? <LoadError error={gamesQuery.error} onRetry={() => gamesQuery.refetch()} /> : null}

      {gamesQuery.isSuccess && published.length === 0 ? (
        <Card className="flex flex-col items-start gap-3 border-2 border-dashed border-line shadow-none">
          <LetterTiles tiles={MIXED_TILES} size="md" />
          <h2 className="font-display text-xl font-extrabold">{games.length > 0 ? text.pickerEmptyTitle : text.pickerNewTitle}</h2>
          <p className="text-base text-ink-soft">{games.length > 0 ? text.pickerEmptyDescription : text.pickerNewDescription}</p>
          {games.length > 0 ? (
            <ButtonLink to={`${ROUTES.workspace}?status=DRAFT`}>{text.pickerEmptyAction}</ButtonLink>
          ) : (
            <ButtonLink to={ROUTES.createGame}>{text.pickerNewAction}</ButtonLink>
          )}
        </Card>
      ) : null}

      {gamesQuery.isSuccess && published.length > 0 && played.length === 0 ? (
        <Notice title={text.pickerWaitingTitle} description={text.pickerWaitingDescription} />
      ) : null}

      <PickerSection title={text.pickerPlayedTitle} games={played} />
      <PickerSection title={text.pickerOtherTitle} games={others} />
    </div>
  )
}

const SUBJECT_BORDER: Record<string, string> = {
  MATH: 'border-l-math-mark',
  VIETNAMESE: 'border-l-viet-mark',
  ENGLISH: 'border-l-eng-mark',
}

function rateStrokeColor(percent: number) {
  if (percent >= 75) return 'var(--color-journey-good)'
  if (percent >= 55) return 'var(--color-journey-fair)'
  return 'var(--color-journey-review)'
}

function ProgressRing({ percent, delayMs }: { percent: number; delayMs: number }) {
  const radius = 19
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, percent))
  const offset = circumference * (1 - clamped / 100)
  const style = {
    '--ring-circumference': `${circumference.toFixed(1)}`,
    '--ring-offset': `${offset.toFixed(1)}`,
    '--stagger-delay': `${delayMs}ms`,
  } as CSSProperties

  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-12 w-12 shrink-0 -rotate-90">
      <circle cx="24" cy="24" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="5.5" />
      <circle
        cx="24"
        cy="24"
        r={radius}
        fill="none"
        stroke={rateStrokeColor(clamped)}
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className="results-ring-fill"
        style={style}
      />
    </svg>
  )
}

// playCount không tính lượt tự luyện ở nhà, nên mục thứ hai gọi là "khác" chứ không phải "chưa chơi".
function PickerSection({ title, games }: { title: string; games: ReadonlyArray<GameSummary> }) {
  if (games.length === 0) return null

  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="font-display text-xl font-extrabold">{title}</h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {games.map((game, index) => (
          <li
            key={game.gameId}
            className="results-fade-up"
            style={{ '--stagger-delay': `${Math.min(index, 8) * 55}ms` } as CSSProperties}
          >
            <Link
              to={resultsLink(game.gameId)}
              className={`group flex min-h-16 flex-col gap-1.5 rounded-card border border-l-4 border-line/70 ${SUBJECT_BORDER[game.subject] ?? 'border-l-brand'} bg-surface p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-card-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-display text-lg font-extrabold text-ink group-hover:text-brand-strong">{game.title}</span>
                <span aria-hidden="true" className="mt-0.5 shrink-0 font-bold text-ink-soft transition-transform duration-200 group-hover:translate-x-1 group-hover:text-brand-strong motion-reduce:transition-none">
                  →
                </span>
              </div>
              <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-soft">
                <SubjectChip subject={game.subject} />
                {gradeLevelLabel(game.gradeLevel)} · {gameTypeLabel(game.gameType)}
              </span>
              {game.playCount && game.lastPlayedAt ? (
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-extrabold text-brand-strong">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
                  {text.pickerPlayed(game.playCount, formatRelativeTime(game.lastPlayedAt))}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <ErrorNotice
      title={text.errorTitle}
      message={parseApiError(error, text.errorFallback).message}
      action={
        <Button variant="secondary" onClick={onRetry}>
          {text.retry}
        </Button>
      }
    />
  )
}

function GameResults({ gameId }: { gameId: string }) {
  const [params, setParams] = useSearchParams()
  const filter = parseResultsFilter(params.get('type'))
  const from = parseDateParam(params.get('from'))
  const to = parseDateParam(params.get('to'))
  const classroomParam = parseIdParam(params.get('classroomId'))
  const classroomsQuery = useClassrooms()
  // Lớp đã bị xóa (đường dẫn cũ, hoặc vừa xóa ở trang Lớp học) thì bỏ bộ lọc thay vì lọc ra kết quả rỗng khó hiểu.
  const classroomId =
    classroomParam && (!classroomsQuery.data || classroomsQuery.data.some((item) => item.classroomId === classroomParam))
      ? classroomParam
      : undefined
  const range = useMemo(() => ({ from, to, classroomId }), [from, to, classroomId])
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null)
  const gamesQuery = useGames()
  const game = gamesQuery.data?.find((item) => item.gameId === gameId)
  const insightsQuery = useGameInsights(game ? gameId : null, filterToSessionType(filter), range)

  const setDate = (key: 'from' | 'to', value: string) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (parseDateParam(value)) next.set(key, value)
        else next.delete(key)

        return next
      },
      { replace: true },
    )

  const setClassroom = (value: string) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (parseIdParam(value)) next.set('classroomId', value)
        else next.delete('classroomId')

        return next
      },
      { replace: true },
    )

  const clearDates = () =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.delete('from')
        next.delete('to')

        return next
      },
      { replace: true },
    )

  const selectFilter = (value: ResultsFilter) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (value === 'ALL') next.delete('type')
        else next.set('type', value)

        return next
      },
      { replace: true },
    )

  if (gamesQuery.isPending) return <Pending />

  if (gamesQuery.isError) {
    return (
      <div className="space-y-5">
        <h1 className="font-display text-3xl font-extrabold">{text.title}</h1>
        <LoadError error={gamesQuery.error} onRetry={() => gamesQuery.refetch()} />
      </div>
    )
  }

  if (!game) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-extrabold">{text.notFoundTitle}</h1>
        <p className="text-base text-ink-soft">{text.notFoundDescription}</p>
        <ButtonLink to={ROUTES.results}>{text.backToList}</ButtonLink>
      </div>
    )
  }

  const result = insightsQuery.data
  const filtered = filter !== 'ALL' || Boolean(from || to || classroomId)

  return (
    <div className="space-y-6">
      <header>
        <Link
          to={ROUTES.results}
          className="inline-flex min-h-11 items-center font-bold text-brand-strong underline underline-offset-4"
        >
          {text.backLink}
        </Link>
        <h1 className="font-display text-3xl font-extrabold leading-tight [overflow-wrap:anywhere]">{game.title}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-base font-bold text-ink-soft">
          <SubjectChip subject={game.subject} />
          {[gradeLevelLabel(game.gradeLevel), gameTypeLabel(game.gameType), game.questionCount ? text.questionCount(game.questionCount) : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div role="group" aria-label={text.filterLabel} className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => selectFilter(item.value)}
              className={[
                'inline-flex min-h-11 items-center rounded-full border-2 px-4 text-base font-bold transition',
                filter === item.value
                  ? 'border-brand bg-brand-soft text-brand-strong'
                  : 'border-line bg-surface text-ink-soft hover:bg-brand-soft/60',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div role="group" aria-label={text.dateGroupLabel} className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-3">
          <label className="flex min-w-0 flex-col text-sm font-bold text-ink-soft">
            {text.dateFrom}
            <input
              type="date"
              value={from ?? ''}
              max={to}
              onChange={(event) => setDate('from', event.target.value)}
              className="mt-1 min-h-11 w-full min-w-0 rounded-card border-2 border-line bg-surface px-2 text-base font-semibold text-ink sm:w-auto sm:px-3"
            />
          </label>
          <label className="flex min-w-0 flex-col text-sm font-bold text-ink-soft">
            {text.dateTo}
            <input
              type="date"
              value={to ?? ''}
              min={from}
              onChange={(event) => setDate('to', event.target.value)}
              className="mt-1 min-h-11 w-full min-w-0 rounded-card border-2 border-line bg-surface px-2 text-base font-semibold text-ink sm:w-auto sm:px-3"
            />
          </label>
          {classroomsQuery.data && classroomsQuery.data.length > 0 ? (
            <label className="flex min-w-0 max-w-full flex-col text-sm font-bold text-ink-soft">
              {text.classroomLabel}
              <select
                value={classroomId ?? ''}
                onChange={(event) => setClassroom(event.target.value)}
                className="mt-1 min-h-11 max-w-full rounded-card border-2 border-line bg-surface px-3 text-base font-semibold text-ink"
              >
                <option value="">{text.classroomAll}</option>
                {classroomsQuery.data.map((classroom) => (
                  <option key={classroom.classroomId} value={classroom.classroomId}>
                    {classroom.className}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {from || to ? (
            <Button variant="secondary" onClick={clearDates}>
              {text.dateClear}
            </Button>
          ) : null}
        </div>
      </div>

      {insightsQuery.isPending ? <Pending /> : null}
      {insightsQuery.isError ? <LoadError error={insightsQuery.error} onRetry={() => insightsQuery.refetch()} /> : null}

      {result && !result.insights ? (
        <Notice title={text.unsupportedTitle} description={text.unsupportedDescription} />
      ) : null}
      {result?.insights?.playCount === 0 ? (
        <Notice
          title={filtered ? text.noFilteredPlaysTitle : text.noPlaysTitle}
          description={filtered ? text.noFilteredPlaysDescription : text.noPlaysDescription}
          action={filtered ? (
            <Link to={resultsLink(gameId)} replace className={buttonClass('secondary')}>{text.clearFilters}</Link>
          ) : game.status === 'PUBLISHED' ? (
            <Link to={presentPath(gameId)} target="_blank" rel="noopener noreferrer" className={buttonClass()}>
              {viText.gameCard.present}{' '}
              <span className="sr-only">({viText.gameCard.presentHint})</span>
            </Link>
          ) : (
            <ButtonLink to={`${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(gameId)}`}>{viText.gameCard.continueEdit}</ButtonLink>
          )}
        />
      ) : null}
      {result?.insights?.lowSample ? (
        <p role="note" className="rounded-card bg-warn-soft px-4 py-3 text-base font-bold text-warn-ink">
          {text.lowSample}
        </p>
      ) : null}
      {result?.insights && result.insights.playCount > 0 ? (
        <Insights
          insights={result.insights}
          game={game}
          selectedQuestionId={selectedQuestionId}
          onSelectQuestion={setSelectedQuestionId}
          filter={filterToSessionType(filter)}
          range={range}
        />
      ) : null}

      <p className="text-sm font-semibold text-ink-soft">{text.privacy}</p>
    </div>
  )
}

function Notice({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <Card className="border-2 border-dashed border-line shadow-none">
      <h2 className="font-display text-xl font-extrabold">{title}</h2>
      <p className="mt-1 text-base text-ink-soft">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </Card>
  )
}

interface InsightsProps {
  insights: GameInsights
  game: GameSummary
  selectedQuestionId: string | null
  onSelectQuestion: (questionId: string | null) => void
  filter?: InsightsSessionType
  range: InsightsRange
}

const LEGEND = [
  { label: text.legendGood, color: 'bg-journey-good' },
  { label: text.legendFair, color: 'bg-journey-fair' },
  { label: text.legendReview, color: 'bg-journey-review' },
]

function Insights({ insights, game, selectedQuestionId, onSelectQuestion, filter, range }: InsightsProps) {
  const selected = insights.questions.find((question) => question.questionId === selectedQuestionId)
  const [ambientPaused, setAmbientPaused] = useState(false)
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const trigger = useRef<HTMLElement | SVGElement>(null)

  const closeQuestion = () => {
    onSelectQuestion(null)
    if (trigger.current?.isConnected) trigger.current.focus()
    else detailHeading.current?.focus()
  }

  const openQuestion = (questionId: string, source: HTMLElement | SVGElement) => {
    trigger.current = source
    if (questionId === selectedQuestionId) {
      closeQuestion()
      return
    }
    onSelectQuestion(questionId)
    detailHeading.current?.focus({ preventScroll: true })
    detailHeading.current?.scrollIntoView?.({ block: 'start' })
  }

  const correctPercent = toPercent(insights.correctRate)
  const completionPercent = toPercent(insights.completionRate)

  const stats: ReadonlyArray<{
    value: string
    label: string
    percent?: number
    toneClass: string
    icon?: ReactNode
  }> = [
    {
      value: `${correctPercent}%`,
      label: text.statCorrect,
      percent: correctPercent,
      toneClass: 'border-journey-good/25 bg-brand-soft/45 text-brand-strong',
    },
    {
      value: `${completionPercent}%`,
      label: text.statCompletion,
      percent: completionPercent,
      toneClass: 'border-journey-fair/35 bg-sun-soft/55 text-sun-ink',
    },
    {
      value: String(insights.playCount),
      label: text.statPlays,
      toneClass: 'border-math-mark/25 bg-math-soft/55 text-math-ink',
      icon: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19c0-2.8 2.5-4.5 5.5-4.5s5.5 1.7 5.5 4.5" />
          <circle cx="17" cy="9" r="2.2" />
          <path d="M16.5 14c2 .2 4 1.5 4 4" />
        </svg>
      ),
    },
    {
      value: formatDecimalVi(insights.avgAttemptsPerQuestion),
      label: text.statAttempts,
      toneClass: 'border-eng-mark/25 bg-eng-soft/55 text-eng-ink',
      icon: (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" />
        </svg>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card as="section" aria-labelledby="results-summary" padding="sm" className="flex flex-col">
          <h2 id="results-summary" className="font-display text-xl font-extrabold">
            {text.summaryTitle}
          </h2>
          <dl className="mt-3 grid flex-1 grid-cols-2 gap-2.5 sm:gap-3 lg:auto-rows-fr">
            {stats.map((stat, index) => (
              <div
                key={stat.label}
                style={{ '--stagger-delay': `${index * 80}ms` } as CSSProperties}
                className={`results-fade-up flex min-w-0 items-center justify-between gap-2 rounded-2xl border p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-card motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${stat.toneClass}`}
              >
                <div className="flex min-w-0 flex-col-reverse">
                  <dt className="text-xs font-bold text-ink-soft sm:text-sm">{stat.label}</dt>
                  <dd className="font-display text-2xl font-extrabold text-ink sm:text-3xl">{stat.value}</dd>
                </div>
                {stat.percent !== undefined ? (
                  <ProgressRing percent={stat.percent} delayMs={140 + index * 90} />
                ) : (
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface/80 shadow-xs">
                    {stat.icon}
                  </span>
                )}
              </div>
            ))}
          </dl>
        </Card>
        <ReviewCard
          questions={insights.questions}
          game={game}
          lowSample={insights.lowSample}
          selectedId={selectedQuestionId}
          onOpen={openQuestion}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <Card
          as="section"
          id="results-question-panel"
          aria-labelledby="results-selected"
          padding="sm"
          className={`min-w-0 transition-shadow duration-200 lg:col-start-2 lg:row-start-1 ${selected?.needsReview ? 'ring-2 ring-journey-review/80' : selected ? 'ring-2 ring-brand/40' : ''}`}
        >
          <h2
            ref={detailHeading}
            id="results-selected"
            tabIndex={-1}
            className="scroll-mt-24 text-sm font-extrabold uppercase tracking-wide text-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 lg:scroll-mt-5"
          >
            {text.selectedTitle}
          </h2>
          {selected ? (
            <QuestionDetail key={selected.questionId} gameId={game.gameId} question={selected} filter={filter} range={range} onClose={closeQuestion} />
          ) : (
            <p className="mt-2 text-base font-semibold text-ink-soft">{text.detailHint}</p>
          )}
        </Card>

        <section aria-labelledby="results-map" className="min-w-0 space-y-3 lg:col-start-1 lg:row-start-1">
          <div>
            <h2 id="results-map" className="font-display text-2xl font-extrabold">
              {text.mapTitle}
            </h2>
            <p className="text-base font-semibold text-ink-soft">{text.mapHint}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold text-ink-soft">
              {LEGEND.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span aria-hidden="true" className={`size-3 rounded-full ${item.color}`} />
                  {item.label}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setAmbientPaused(!ambientPaused)}
              className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold text-ink-soft transition hover:border-brand/50 hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong"
            >
              {ambientPaused ? viText.home.resumeAmbient : viText.home.pauseAmbient}
            </button>
          </div>
          <JourneyMap
            questions={insights.questions}
            completionRate={insights.completionRate}
            selectedId={selectedQuestionId}
            ambientPaused={ambientPaused}
            onSelect={openQuestion}
          />
        </section>
      </div>
    </div>
  )
}

function QuestionDetail({
  gameId,
  question,
  filter,
  range,
  onClose,
}: {
  gameId: string
  question: QuestionInsight
  filter?: InsightsSessionType
  range: InsightsRange
  onClose: () => void
}) {
  const query = useQuestionInsights(gameId, question.questionId, filter, range)
  const detail = query.data
  const { commonWrong } = question
  const correctPercent = toPercent(question.correctRate)
  const distribution = detail?.distribution ?? []
  const totalDistribution = detail
    ? Math.max(
        detail.answeredCount ?? 0,
        distribution.reduce((sum, item) => sum + item.count, 0) + (detail.otherCount ?? 0) + (detail.noAnswerCount ?? 0),
        1,
      )
    : 1

  return (
    <section aria-label={text.detailTitle(question.order)} className="results-fade-up mt-2 [overflow-wrap:anywhere]">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-display text-xl font-extrabold">
          {text.detailTitle(question.order)}
          {/* Câu không có đề thì Backend trả nhãn "Câu N": không lặp lại sau tiêu đề */}
          {detail && !/^Câu \d+$/.test(detail.text) ? `: ${detail.text}` : ''}
        </h3>
        <Button variant="secondary" className="shrink-0" onClick={onClose}>
          {text.detailClose}
        </Button>
      </div>
      {query.isPending ? <Pending /> : null}
      {query.isError ? <p role="alert" className="font-bold">{text.detailError}</p> : null}
      {detail ? (
        <>
          {detail.needsReview ? (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-sm font-extrabold text-warn-ink">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-journey-review" />
              {text.detailNeedsReview}
            </p>
          ) : null}
          <p className="mt-2 text-base font-bold text-ink-soft">
            {text.detailRate(correctPercent)} ·{' '}
            {text.detailAttempts(formatDecimalVi(question.avgAttempts))}
          </p>
          <div aria-hidden="true" className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-ink/10">
            <div
              className="results-bar-fill h-full rounded-full"
              style={{
                width: `${Math.max(4, correctPercent)}%`,
                backgroundColor: rateStrokeColor(correctPercent),
              }}
            />
          </div>
          {commonWrong.length > 0 ? (
            <>
              <h4 className="mt-3 text-base font-extrabold">{text.detailCommonWrong}</h4>
              <ul className="mt-1 space-y-1">
                {commonWrong.map(({ label, count }) => (
                  <li key={label} className="rounded-xl bg-warn-soft/70 px-3 py-1.5 text-sm font-bold text-warn-ink">
                    {label} · {text.detailCount(count)}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <h4 className="mt-3 text-base font-extrabold">{text.detailDistribution}</h4>
          {distribution.length === 0 ? (
            <p className="mt-1 text-base text-ink-soft">{text.detailEmpty}</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {distribution.map((share, index) => {
                const shareWidth = Math.max(6, Math.round((share.count / totalDistribution) * 100))
                return (
                  <li
                    key={`${share.label}|${share.correct}`}
                    className={`rounded-xl border px-3 py-2 ${share.correct ? 'border-brand/30 bg-brand-soft/45' : 'border-line/70 bg-paper/70'}`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm font-bold">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className={share.correct ? 'text-brand-strong' : 'text-ink'}>{share.label}</span>
                        {share.correct ? <span className="text-xs font-extrabold text-brand-strong">({text.detailCorrectTag})</span> : null}
                      </span>
                      <span className="shrink-0 text-xs font-extrabold text-ink-soft">{text.detailCount(share.count)}</span>
                    </div>
                    <div aria-hidden="true" className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-ink/8">
                      <div
                        className={`results-bar-fill h-full rounded-full ${share.correct ? 'bg-journey-good' : 'bg-journey-fair'}`}
                        style={{
                          width: `${shareWidth}%`,
                          '--stagger-delay': `${index * 70}ms`,
                        } as CSSProperties}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {detail.otherCount > 0 ? <p className="mt-2 text-sm font-semibold text-ink-soft">{text.detailOther(detail.otherCount)}</p> : null}
          {detail.noAnswerCount > 0 ? <p className="text-sm font-semibold text-ink-soft">{text.detailNoAnswer(detail.noAnswerCount)}</p> : null}
        </>
      ) : null}
    </section>
  )
}

const REVIEW_SHOWN = 3

function ReviewCard({
  questions,
  game,
  lowSample,
  selectedId,
  onOpen,
}: {
  questions: ReadonlyArray<QuestionInsight>
  game: GameSummary
  lowSample: boolean
  selectedId: string | null
  onOpen: (questionId: string, source: HTMLButtonElement) => void
}) {
  const review = reviewQuestions(questions)
  const shown = review.slice(0, REVIEW_SHOWN)
  // Game ôn tập nhận tối đa REVIEW_MAX_QUESTIONS câu: lấy các câu yếu nhất, nút nói đúng số câu được đưa vào.
  const seeded = review.slice(0, REVIEW_MAX_QUESTIONS)
  const orders = seeded.map(({ order }) => order).sort((a, b) => a - b)

  return (
    <Card as="section" aria-labelledby="results-review" padding="sm" className="min-w-0 border-sun/70 bg-warn-soft text-warn-ink">
      <h2 id="results-review" className="font-display text-xl font-extrabold">
        {text.reviewTitle}
      </h2>
      {review.length > 0 ? (
        <>
          <ul className="mt-2 space-y-2">
            {shown.map((question, index) => {
              const wrong = question.commonWrong[0]?.label
              const rate = toPercent(question.correctRate)

              return (
                <li
                  key={question.questionId}
                  className="results-fade-up"
                  style={{ '--stagger-delay': `${120 + index * 70}ms` } as CSSProperties}
                >
                  <button
                    type="button"
                    aria-controls="results-question-panel"
                    aria-expanded={question.questionId === selectedId}
                    aria-label={`${text.detailOpen(question.order)}: ${question.text}`}
                    aria-describedby={`results-review-summary-${question.order}`}
                    onClick={(event) => onOpen(question.questionId, event.currentTarget)}
                    className="group flex min-h-12 w-full items-center gap-3 rounded-xl border border-sun/50 bg-surface px-3 py-2 text-left text-ink transition duration-200 hover:-translate-y-0.5 hover:border-brand hover:shadow-xs focus-visible:outline-2 aria-expanded:border-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  >
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className="block font-bold">{text.reviewQuestion(question.order, question.text)}</span>
                      <span id={`results-review-summary-${question.order}`} className="block text-sm font-semibold text-warn-ink">
                        {text.reviewRate(rate)}
                        {wrong ? ` ${text.reviewCommonWrong(wrong)}` : ''}
                      </span>
                      <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-warn-soft">
                        <span
                          className="results-bar-fill block h-full rounded-full"
                          style={{
                            width: `${Math.max(6, rate)}%`,
                            backgroundColor: rateStrokeColor(rate),
                            '--stagger-delay': `${200 + index * 80}ms`,
                          } as CSSProperties}
                        />
                      </span>
                    </span>
                    <Icon name="chevronDown" className="h-5 w-5 -rotate-90 shrink-0 text-brand-strong transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </button>
                </li>
              )
            })}
          </ul>
          {review.length > REVIEW_SHOWN ? (
            <p className="mt-2 text-sm font-bold">{text.reviewMore(review.length - REVIEW_SHOWN)}</p>
          ) : null}
          <ButtonLink to={reviewLink(game, seeded)} variant="accent" className="mt-4">
            {text.reviewCreate(joinOrdersVi(orders), orders.length)}
          </ButtonLink>
          <p className="mt-2 text-sm font-bold">{text.reviewHint}</p>
        </>
      ) : (
        // Ít lượt thì "không có câu cần ôn" chỉ là chưa đủ số liệu, không phải cả lớp làm tốt.
        <p className="mt-2 text-base font-bold">{lowSample ? text.reviewNotEnough : text.reviewGood}</p>
      )}
    </Card>
  )
}
