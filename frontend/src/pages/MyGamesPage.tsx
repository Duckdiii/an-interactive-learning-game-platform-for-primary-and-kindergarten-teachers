import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/Button'
import ButtonLink from '../components/ButtonLink'
import GameShelf from '../components/myGames/GameShelf'
import type { GameCardActions } from '../components/GameCard'
import Dialog from '../components/ui/Dialog'
import ErrorNotice from '../components/ui/ErrorNotice'
import Icon from '../components/ui/Icon'
import SubjectChip from '../components/ui/SubjectChip'
import LetterTiles from '../components/ui/LetterTiles'
import { MIXED_TILES } from '../components/ui/tileSets'
import { inputClass } from '../components/ui/formStyles'
import {
  GRADE_LEVEL_VALUES,
  SUBJECT_VALUES,
  gradeLevelLabel,
  subjectLabel,
} from '../constants/labels'
import { viText } from '../constants/viText'
import { useDeleteGames, useDuplicateGame, useGames, useUnpublishGame } from '../hooks/useGames'
import { usePageTitle } from '../hooks/usePageTitle'
import { ROUTES } from '../routes/paths'
import { parseApiError } from '../utils/apiError'
import {
  EMPTY_LIST_FILTERS,
  countBySubject,
  filterGames,
  hasActiveFilter,
} from '../utils/gameFilters'
import type { GameListFilters } from '../utils/gameFilters'
import { groupByAge, shelfOf, sortGames } from '../utils/gameShelves'
import type { ShelfKey, ShelfSort } from '../utils/gameShelves'
import type { GameSummary } from '../types/game-summary.types'

// Bộ lọc nằm trên địa chỉ (?q=...&status=...): tải lại trang, bấm Quay lại hoặc gửi đường dẫn cho đồng nghiệp
// đều giữ nguyên danh sách đang xem, và các nút thống kê ở Trang chủ dẫn thẳng tới đúng bộ lọc.
// status chọn kệ đang xem ở trang "Xem tất cả" (trống là trang kệ); sort chỉ dùng ở trang đó.
const PARAM_KEYS = ['q', 'status', 'subject', 'grade', 'sort'] as const

// Thứ tự hiện trên trang; status trên địa chỉ là khóa của kệ (PLAYED không phải trạng thái game mà là kệ "Lớp đã chơi").
// Game đã có lớp chơi thì không xóa được (máy chủ giữ kết quả), nên kệ đó không có chế độ chọn để xóa.
const SHELVES = {
  DRAFT: { title: viText.myGames.draftsShelf, note: viText.myGames.draftsNote, empty: viText.myGames.draftsEmpty, sort: 'updated', deletable: true },
  PUBLISHED: { title: viText.myGames.publishedShelf, note: viText.myGames.publishedNote, empty: viText.myGames.publishedEmpty, sort: 'updated', deletable: true },
  PLAYED: { title: viText.myGames.playedShelf, note: viText.myGames.playedNote, empty: viText.myGames.playedEmpty, sort: 'played', deletable: false },
} as const satisfies Record<ShelfKey, { title: string; note: string; empty: string; sort: ShelfSort; deletable: boolean }>

// Một hàng kệ ở khổ rộng nhất (4 cột); trang "Xem tất cả" tải thêm từng đợt.
const SHELF_PREVIEW = 4
const PAGE_SIZE = 12
const SEE_ALL_CLASS = 'inline-flex min-h-11 items-center font-bold text-brand-strong underline underline-offset-4 hover:text-brand'

type ShelfStatus = keyof typeof SHELVES
const isShelfStatus = (value: string): value is ShelfStatus => value in SHELVES

type PageFilters = GameListFilters & { sort: string }

function readFilters(params: URLSearchParams): PageFilters {
  return {
    q: params.get('q') ?? '',
    status: params.get('status') ?? '',
    subject: params.get('subject') ?? '',
    grade: params.get('grade') ?? '',
    sort: params.get('sort') ?? '',
  }
}

export default function MyGamesPage() {
  usePageTitle(viText.myGames.title)
  const gamesQuery = useGames()
  const duplicateMutation = useDuplicateGame()
  const [copyId, setCopyId] = useState<string | null>(null)
  const shownCopy = useRef<string | null>(null)
  const unpublishMutation = useUnpublishGame()
  const [unpublishTarget, setUnpublishTarget] = useState<GameSummary | null>(null)
  const [unpublishError, setUnpublishError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  // "Tạo N trò chơi" xong thì chuyển về đây kèm số game vừa tạo (qua trạng thái điều hướng): hiện thông báo một lần rồi xóa khỏi lịch sử để tải lại trang không hiện lại.
  const [createdCount] = useState(() => {
    const created = (location.state as { created?: unknown } | null)?.created

    return typeof created === 'number' && created > 0 ? created : 0
  })

  const clearedRef = useRef(false)

  useEffect(() => {
    if (createdCount === 0 || clearedRef.current) return

    clearedRef.current = true
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
  }, [createdCount, location.pathname, location.search, navigate])
  // Ô tìm kiếm giữ chữ gõ ở state cục bộ (gõ không bị giật/nhảy con trỏ), rồi đồng bộ lên địa chỉ; khi địa chỉ đổi từ
  // ngoài (Quay lại, "Xóa bộ lọc") thì ô tìm kiếm theo địa chỉ.
  const urlQuery = params.get('q') ?? ''
  const [search, setSearch] = useState(urlQuery)
  const [syncedQuery, setSyncedQuery] = useState(urlQuery)

  if (urlQuery !== syncedQuery) {
    setSyncedQuery(urlQuery)
    setSearch(urlQuery)
  }

  const filters = { ...readFilters(params), q: search }
  // Thời điểm tải dữ liệu làm mốc "bây giờ": thời gian tương đối được tính lại mỗi lần danh sách được làm mới.
  const games = gamesQuery.data ?? []
  const hasData = gamesQuery.data !== undefined
  const subjectCounts = countBySubject(games)
  // Trạng thái lạ trên địa chỉ (đường dẫn cũ) thì về trang kệ.
  const view = isShelfStatus(filters.status) ? filters.status : ''
  // Mỗi kệ có cách sắp mặc định (kệ đã chơi: mới chơi trước); trên địa chỉ chỉ ghi khi khác mặc định.
  const defaultSort: ShelfSort = view ? SHELVES[view].sort : 'updated'
  const sort: ShelfSort = filters.sort === 'title' ? 'title' : defaultSort
  const searchFilters = { q: filters.q, subject: filters.subject, grade: filters.grade, status: '' }
  const matched = filterGames(games, searchFilters)
  const filtering = hasActiveFilter(searchFilters)
  const shownCount = view ? matched.filter((game) => shelfOf(game) === view).length : matched.length

  const withParams = (patch: Partial<PageFilters>) => {
    const next = new URLSearchParams(params)

    for (const key of PARAM_KEYS) {
      const value = patch[key] ?? filters[key]
      if (value) next.set(key, value)
      else next.delete(key)
    }

    const query = next.toString()

    return query ? `?${query}` : location.pathname
  }

  const update = (patch: Partial<PageFilters>) => {
    const next = new URLSearchParams(params)

    for (const key of PARAM_KEYS) {
      const value = patch[key] ?? filters[key]
      if (value) next.set(key, value)
      else next.delete(key)
    }

    // replace: gõ tìm kiếm từng chữ không làm đầy lịch sử trình duyệt.
    setParams(next, { replace: true })
  }

  // Đưa cô tới bản sao đúng một lần. Làm trong effect để dùng bộ lọc hiện tại, không phải bộ lọc lúc bấm.
  useEffect(() => {
    if (!copyId || shownCopy.current === copyId || !games.some((game) => game.gameId === copyId)) return
    // Bản sao là bản nháp: đang xem kệ khác, hoặc kệ sắp theo tên (bị cắt trang), thì có thể không có nó.
    if (view && (view !== 'DRAFT' || sort === 'title')) {
      update({ status: view === 'DRAFT' ? view : '', sort: '' })
      return
    }
    shownCopy.current = copyId
    // Cô đang gõ hay đang chọn bộ lọc thì không cuộn, không giành tiêu điểm.
    if (document.activeElement?.matches('input, select, textarea')) return
    const card = document.getElementById(`card-${copyId}`)
    card?.scrollIntoView?.({ block: 'center' })
    card?.focus({ preventScroll: true })
  })

  const cardActions: GameCardActions = {
    busy: duplicateMutation.isPending || unpublishMutation.isPending,
    highlightId: copyId,
    onDuplicate: (game) => {
      setActionNotice(null)
      setCopyId(null)
      duplicateMutation.mutate(game.gameId, {
        onSuccess: (copy) => {
          setCopyId(copy.gameId)
          setActionNotice({
            tone: 'success',
            message: viText.myGames.duplicatedResult.replace('{title}', game.title).replace('{copy}', 'cpf' in copy ? copy.cpf.metadata.title : copy.metadata.title),
          })
        },
        onError: (error) => {
          setActionNotice({
            tone: 'error',
            message: parseApiError(error, viText.myGames.actionFailed).message,
          })
        },
      })
    },
    onUnpublish: (game) => {
      setUnpublishError(null)
      setUnpublishTarget(game)
    },
  }

  const closeUnpublishDialog = () => {
    if (unpublishMutation.isPending) return
    setUnpublishTarget(null)
    setUnpublishError(null)
  }

  const confirmUnpublish = () => {
    if (!unpublishTarget) return
    const target = unpublishTarget
    setUnpublishError(null)
    unpublishMutation.mutate(target.gameId, {
      onSuccess: () => {
        setUnpublishTarget(null)
        setActionNotice({
          tone: 'success',
          message: viText.myGames.unpublishedResult.replace('{title}', target.title),
        })
      },
      onError: (error) => {
        const parsed = parseApiError(error, viText.myGames.actionFailed)
        setUnpublishError(parsed.code === 'CONFLICT' ? viText.myGames.unpublishConflict : parsed.message)
      },
    })
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">{viText.myGames.title}</h1>
        <ButtonLink to={ROUTES.createGame} variant="accent" className="shrink-0">
          {viText.myGames.createAction}
        </ButtonLink>
      </header>

      {createdCount > 0 ? (
        <p role="status" className="rounded-2xl border-2 border-brand/30 bg-brand-soft/40 p-4 text-base font-semibold text-ink">
          {viText.generator.createdMany.replace('{n}', String(createdCount))}
        </p>
      ) : null}

      {actionNotice ? (
        actionNotice.tone === 'error' ? (
          <ErrorNotice title={viText.home.errorTitle} message={actionNotice.message} />
        ) : (
          // Dính trên màn hình: trang cuộn tới bản sao thì lời báo vẫn còn trong tầm mắt.
          <p role="status" className="sticky top-[4.5rem] z-20 rounded-2xl border-2 border-brand/30 bg-brand-soft p-4 text-base font-semibold text-ink lg:top-2">
            {actionNotice.message}
          </p>
        )
      ) : null}

      {gamesQuery.isPending ? <ListSkeleton /> : null}

      {gamesQuery.isError ? (
        <ErrorNotice
          title={viText.home.errorTitle}
          message={
            parseApiError(gamesQuery.error, viText.home.errorFallback).message
          }
          action={
            <Button variant="secondary" onClick={() => gamesQuery.refetch()}>
              {viText.home.retry}
            </Button>
          }
        />
      ) : null}

      {hasData && games.length === 0 ? <EmptyLibrary /> : null}

      {hasData && games.length > 0 ? (
        <>
          <section
            aria-label={viText.myGames.searchLabel}
            className="rounded-card border border-line bg-surface p-3.5 shadow-card sm:p-4"
          >
            {/* Hàng 1: Tìm kiếm + Khối lớp + Trạng thái — cân đối 1 hàng trên laptop/desktop */}
            <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_11.5rem_14.5rem]">
              <div className="relative min-w-0">
                <label htmlFor="game-search" className="sr-only">
                  {viText.myGames.searchLabel}
                </label>
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft">
                  <Icon name="search" />
                </span>
                <input
                  id="game-search"
                  type="search"
                  value={filters.q}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    update({ q: event.target.value })
                  }}
                  placeholder={viText.myGames.searchPlaceholder}
                  autoComplete="off"
                  className={`${inputClass()} pl-11 [&::-webkit-search-cancel-button]:hidden ${filters.q ? 'pr-10' : ''}`}
                />
                {filters.q ? (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => {
                      setSearch('')
                      update({ q: '' })
                    }}
                    className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink-soft transition hover:bg-paper hover:text-ink"
                  >
                    <span aria-hidden="true" className="text-base font-bold leading-none">×</span>
                  </button>
                ) : null}
              </div>
              <div className="min-w-0">
                <label htmlFor="filter-grade" className="sr-only">
                  {viText.myGames.gradeLabel}
                </label>
                <select
                  id="filter-grade"
                  value={filters.grade}
                  onChange={(event) => update({ grade: event.target.value })}
                  className={inputClass()}
                >
                  <option value="">
                    {viText.myGames.gradeLabel}: {viText.myGames.allOption}
                  </option>
                  {GRADE_LEVEL_VALUES.map((grade) => (
                    <option key={grade} value={grade}>
                      {gradeLevelLabel(grade)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label htmlFor="filter-status" className="sr-only">
                  {viText.myGames.statusLabel}
                </label>
                <select
                  id="filter-status"
                  value={view}
                  onChange={(event) => update({ status: event.target.value, sort: '' })}
                  className={inputClass()}
                >
                  <option value="">
                    {viText.myGames.statusLabel}: {viText.myGames.allOption}
                  </option>
                  {Object.entries(SHELVES).map(([key, shelf]) => (
                    <option key={key} value={key}>
                      {shelf.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Hàng 2: Lọc nhanh theo môn + đếm kết quả + nút Xóa lọc tại chỗ */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-line/70 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span aria-hidden="true" className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">
                  Môn:
                </span>
                <div role="group" aria-label={viText.myGames.filtersLabel} className="flex flex-wrap items-center gap-1.5">
                  {/* Đặt số lượng trong ngoặc để tránh đọc nhầm "Toán 3" thành "Toán lớp 3". */}
                  <SubjectChip
                    subject=""
                    size="sm"
                    label={`${viText.myGames.statusAll} (${games.length})`}
                    selected={filters.subject === ''}
                    onClick={() => update({ subject: '' })}
                  />
                  {SUBJECT_VALUES.map((subject) => (
                    <SubjectChip
                      key={subject}
                      subject={subject}
                      size="sm"
                      label={`${subjectLabel(subject)} (${subjectCounts[subject] ?? 0})`}
                      selected={filters.subject === subject}
                      onClick={() => update({ subject: filters.subject === subject ? '' : subject })}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <p role="status" className="text-sm font-semibold text-ink-soft">
                  {filtering || view
                    ? `Hiển thị ${shownCount} trên ${games.length} trò chơi`
                    : `${games.length} trò chơi`}
                </p>
                {filtering || view ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      update({ ...EMPTY_LIST_FILTERS, sort: '' })
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-paper px-3 py-1 text-xs font-extrabold text-brand-strong transition hover:border-brand/50 hover:bg-brand-soft"
                  >
                    <span aria-hidden="true">×</span>
                    Xóa lọc
                  </button>
                ) : null}
              </div>
            </div>
          </section>

          {view ? (
            <ShelfView
              // Đổi kệ thì dựng lại, để chế độ chọn xóa không đi theo sang kệ không được xóa.
              key={view}
              // Đổi bộ lọc hay cách sắp thì bắt đầu lại từ trang đầu của "Xem thêm" (không dùng key để ô sắp xếp giữ focus).
              resetKey={`${view}|${filters.q}|${filters.subject}|${filters.grade}|${sort}`}
              title={SHELVES[view].title}
              games={matched.filter((game) => shelfOf(game) === view)}
              sort={sort}
              dateSort={SHELVES[view].sort}
              deletable={SHELVES[view].deletable}
              actions={cardActions}
              backTo={withParams({ status: '', sort: '' })}
              onSort={(next) => update({ sort: next === defaultSort ? '' : next })}
              empty={
                filtering ? (
                  <NoMatch onClear={() => update({ ...EMPTY_LIST_FILTERS, sort: '' })} />
                ) : (
                  <p className="text-base font-semibold text-ink-soft">{SHELVES[view].empty}</p>
                )
              }
            />
          ) : matched.length === 0 ? (
            <NoMatch onClear={() => update(EMPTY_LIST_FILTERS)} />
          ) : (
            (Object.keys(SHELVES) as ShelfKey[]).map((status) => {
              const shelfGames = sortGames(matched.filter((game) => shelfOf(game) === status), SHELVES[status].sort)
              // Đang lọc thì hiện đủ kết quả; không lọc thì mỗi kệ một hàng, phần còn lại ở "Xem tất cả".
              const shown = filtering ? shelfGames : shelfGames.slice(0, SHELF_PREVIEW)
              const shelf = SHELVES[status]
              const showCreate = status === 'DRAFT' && shelfGames.length > 0 && !filtering
              const hasMore = shown.length < shelfGames.length

              return (
                <GameShelf
                  key={status}
                  id={`shelf-${status.toLowerCase()}`}
                  title={shelf.title}
                  note={shelf.note}
                  games={shown}
                  actions={cardActions}
                  empty={filtering ? viText.myGames.shelfNoMatch : shelf.empty}
                  action={showCreate || hasMore ? (
                    <>
                      {showCreate ? (
                        <Link to={ROUTES.createGame} className={SEE_ALL_CLASS}>
                          {viText.myGames.newGame}
                        </Link>
                      ) : null}
                      {hasMore ? (
                        <Link to={withParams({ status })} className={SEE_ALL_CLASS}>
                          {viText.myGames.seeAll.replace('{n}', String(shelfGames.length))}
                        </Link>
                      ) : null}
                    </>
                  ) : null}
                />
              )
            })
          )}
        </>
      ) : null}

      {unpublishTarget ? (
        <Dialog
          title={viText.myGames.unpublishTitle}
          describedById="unpublish-game-description"
          onEscape={closeUnpublishDialog}
        >
          <p id="unpublish-game-description" className="text-base leading-7 text-ink-soft">
            {viText.myGames.unpublishDescription.replace('{title}', unpublishTarget.title)}
          </p>
          {(unpublishTarget.playCount ?? 0) > 0 ? (
            <p className="mt-2 text-sm leading-6 text-ink-soft">{viText.myGames.unpublishPlayedNote}</p>
          ) : null}
          {unpublishError ? (
            <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">
              {unpublishError}
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="secondary" disabled={unpublishMutation.isPending} onClick={closeUnpublishDialog}>
              {viText.myGames.unpublishCancel}
            </Button>
            <Button disabled={unpublishMutation.isPending} onClick={confirmUnpublish}>
              {unpublishMutation.isPending ? viText.myGames.unpublishing : viText.myGames.unpublishConfirm}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}

function NoMatch({ onClear }: { onClear: () => void }) {
  return (
    <section className="rounded-2xl border-2 border-dashed border-ink/20 bg-white p-8 text-center">
      <h2 className="text-xl font-bold">{viText.myGames.noMatchTitle}</h2>
      <p className="mx-auto mt-2 max-w-md text-base leading-7 text-ink-soft">{viText.myGames.noMatchDescription}</p>
      <Button variant="secondary" className="mt-5" onClick={onClear}>
        {viText.myGames.clearFilters}
      </Button>
    </section>
  )
}

function ShelfView({
  resetKey,
  title,
  games,
  sort,
  dateSort,
  deletable,
  actions,
  backTo,
  onSort,
  empty,
}: {
  resetKey: string
  title: string
  games: ReadonlyArray<GameSummary>
  sort: ShelfSort
  // Cách sắp theo thời gian của kệ này (lần sửa, hoặc lần lớp chơi); cách còn lại luôn là tên A–Z.
  dateSort: ShelfSort
  deletable: boolean
  actions: GameCardActions
  backTo: string
  onSort: (sort: ShelfSort) => void
  empty: ReactNode
}) {
  const [shown, setShown] = useState(PAGE_SIZE)
  const [prevKey, setPrevKey] = useState(resetKey)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [confirming, setConfirming] = useState(false)
  const remove = useDeleteGames()
  const resultRef = useRef<HTMLParagraphElement>(null)

  // Đổi bộ lọc hay cách sắp thì danh sách đổi chỗ: về trang đầu và bỏ chọn, để không xóa game cô không còn thấy.
  if (resetKey !== prevKey) {
    setPrevKey(resetKey)
    setShown(PAGE_SIZE)
    setSelected(new Set())
  }
  const page = sortGames(games, sort).slice(0, shown)
  const groups =
    sort === 'title'
      ? [{ key: 'title', title: viText.myGames.sortTitle, games: page }]
      : groupByAge(page, sort).map((group) => ({ key: group.key, title: viText.myGames.ageGroups[group.key], games: group.games }))
  const remaining = games.length - page.length
  // Chỉ tính game đang hiện trên trang (cô chỉ xóa cái đang thấy).
  const chosen = page.filter((game) => selected.has(game.gameId)).map((game) => game.gameId)

  const stopSelecting = () => {
    setSelecting(false)
    setSelected(new Set())
  }

  const toggle = (gameId: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (!next.delete(gameId)) next.add(gameId)
      return next
    })

  const confirmDelete = () => {
    setConfirming(false)
    remove.mutate(chosen, {
      onSuccess: ({ failed }) => {
        // Game chưa xóa được vẫn được chọn để thử lại; xóa hết thì thoát chế độ chọn.
        if (failed.length > 0) setSelected(new Set(failed))
        else stopSelecting()
        // Nút "Xóa" vừa bấm đã khóa hoặc biến mất: đưa tiêu điểm tới câu báo kết quả.
        resultRef.current?.focus()
      },
    })
  }

  const outcome = remove.data

  return (
    <section aria-labelledby="shelf-view-title" className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Link to={backTo} className={SEE_ALL_CLASS}>
            <span aria-hidden="true">← </span>
            {viText.myGames.backToShelves}
          </Link>
          <h2 id="shelf-view-title" className="font-display text-2xl font-extrabold text-ink">
            {title} <span className="text-base font-semibold text-ink-soft">({games.length})</span>
          </h2>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {deletable && games.length > 0 && !selecting ? (
            <Button variant="secondary" onClick={() => setSelecting(true)}>
              {viText.myGames.select}
            </Button>
          ) : null}
          <div className="w-48">
            <label htmlFor="shelf-sort" className="sr-only">
              {viText.myGames.sortLabel}
            </label>
            <select id="shelf-sort" value={sort} onChange={(event) => onSort(event.target.value as ShelfSort)} className={inputClass()}>
              <option value={dateSort}>{dateSort === 'played' ? viText.myGames.sortPlayed : viText.myGames.sortUpdated}</option>
              <option value="title">{viText.myGames.sortTitle}</option>
            </select>
          </div>
        </div>
      </div>

      <p ref={resultRef} tabIndex={-1} role="status" className={outcome ? 'rounded-2xl bg-surface p-4 text-base font-semibold text-ink shadow-card' : 'sr-only'}>
        {remove.isPending ? viText.myGames.deleting : null}
        {outcome
          ? [
              outcome.deleted.length ? viText.myGames.deletedResult.replace('{n}', String(outcome.deleted.length)) : '',
              outcome.inUse.length ? viText.myGames.inUseResult.replace('{n}', String(outcome.inUse.length)) : '',
              outcome.failed.length ? viText.myGames.failedResult.replace('{n}', String(outcome.failed.length)) : '',
            ]
              .filter(Boolean)
              .join(' ')
          : null}
      </p>

      {selecting ? (
        <div className="sticky top-2 z-30 flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-card">
          <span className="text-base font-semibold text-ink">{viText.myGames.selectedCount.replace('{n}', String(chosen.length))}</span>
          <Button className="ml-auto" disabled={chosen.length === 0 || remove.isPending} onClick={() => setConfirming(true)}>
            {viText.myGames.deleteSelected.replace('{n}', String(chosen.length))}
          </Button>
          <Button variant="ghost" onClick={stopSelecting}>
            {viText.myGames.cancelSelect}
          </Button>
        </div>
      ) : null}

      {confirming ? (
        <Dialog title={viText.myGames.deleteTitle.replace('{n}', String(chosen.length))} describedById="delete-games-description" onEscape={() => setConfirming(false)}>
          <p id="delete-games-description" className="text-base leading-7 text-ink-soft">
            {viText.myGames.deleteDescription}
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {viText.myGames.deleteCancel}
            </Button>
            <Button onClick={confirmDelete}>{viText.myGames.deleteConfirm}</Button>
          </div>
        </Dialog>
      ) : null}

      {games.length === 0 ? empty : null}

      {groups.map((group) => (
        <GameShelf
          key={group.key}
          id={`group-${group.key}`}
          headingLevel="h3"
          title={group.title}
          games={group.games}
          selection={selecting ? { isSelected: (gameId) => selected.has(gameId), toggle } : undefined}
          actions={actions}
        />
      ))}

      {remaining > 0 ? (
        <div className="text-center">
          <Button variant="secondary" onClick={() => setShown((count) => count + PAGE_SIZE)}>
            {viText.myGames.showMore.replace('{n}', String(Math.min(PAGE_SIZE, remaining)))}
          </Button>
        </div>
      ) : null}
    </section>
  )
}

function EmptyLibrary() {
  return (
    <section className="rounded-3xl border-2 border-dashed border-ink/20 bg-white p-8 text-center sm:p-12">
      <LetterTiles tiles={MIXED_TILES} className="justify-center" />
      <h2 className="mt-8 text-2xl font-extrabold">{viText.myGames.emptyTitle}</h2>
      <p className="mx-auto mt-2 max-w-md text-base leading-7 text-ink-soft">
        {viText.myGames.emptyDescription}
      </p>
      <ButtonLink to={ROUTES.createGame} className="mt-6">
        {viText.myGames.emptyAction}
      </ButtonLink>
    </section>
  )
}

function ListSkeleton() {
  return (
    <div role="status" aria-label={viText.home.loadingLabel}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-56 animate-pulse rounded-2xl bg-ink/5 motion-reduce:animate-none"
          />
        ))}
      </div>
      <span className="sr-only">{viText.home.loadingLabel}</span>
    </div>
  )
}
