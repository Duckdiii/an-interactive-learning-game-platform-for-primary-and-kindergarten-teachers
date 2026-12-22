import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveCpfGame } from '../../services/reviseService'
import type { CpfGame } from '../../types/cpf-game.types'
import type { CpfGameResponse } from '../../types/game-response.types'
import { CPF_ASSET_NAMES } from './cpfAssetNames'
import { addChoice, draftProblem, moveRound, removeChoice, setZone, toggleCorrect } from './cpfDraft'
import CpfWorkspace from './CpfWorkspace'

vi.mock('../../games/cpf/CpfRenderer', () => ({
  default: ({ mode, game }: { mode: string; game: CpfGame }) =>
    mode === 'preview' ? <p>xem thử: {game.content.rounds.map((round) => round.id).join()}</p> : <div />,
}))
const chat = vi.hoisted(() => ({
  current: null as null | { blockedReason: string | null; onSending: () => void; onRevised: (game: unknown) => string | void },
}))
vi.mock('./ReviseChatPanel', () => ({
  default: (props: NonNullable<typeof chat.current>) => {
    chat.current = props
    return null
  },
}))
const regenerate = vi.hoisted(() => ({ preview: null as null | ((game: unknown) => boolean) }))
vi.mock('./RegenerateGameButton', () => ({
  default: ({ disabled, onPreview }: { disabled: boolean; onPreview: (game: unknown) => boolean }) => {
    regenerate.preview = onPreview
    return <button disabled={disabled}>Tạo lại</button>
  },
}))
vi.mock('../../hooks/useTeacherIdentity', () => ({ useTeacherIdentity: () => ({ teacherId: 't1', cacheOwner: 't1' }) }))
vi.mock('../../hooks/useUnsavedChangesGuard', () => ({ useUnsavedChangesGuard: () => {} }))
vi.mock('../../services/reviseService', () => ({ saveCpfGame: vi.fn() }))

const repo = join(__dirname, '../../../../backend/src')
const load = (name: string) => JSON.parse(readFileSync(join(repo, `test/resources/cpf-examples/${name}.json`), 'utf8')) as CpfGame

beforeEach(() => {
  vi.mocked(saveCpfGame).mockReset().mockResolvedValue({} as CpfGameResponse)
})

describe('cpfDraft', () => {
  it('đáp án đúng đi theo thêm, xóa; bỏ đáp án đúng thì chặn lưu', () => {
    const game = load('rabbit-pick-carrots')
    expect(draftProblem(game)).toBeNull()
    const removed = removeChoice(game, 0, 'c2')
    expect(draftProblem(removed)).toBe('Câu 1: chưa chọn đáp án đúng.')
    const added = addChoice(toggleCorrect(removed, 0, 'c1'), 0)
    expect(added.content.rounds[0].choices.map((c) => c.id)).toEqual(['c1', 'c2', 'c3'])
    expect(draftProblem(added)).toBe('Câu 1: có đáp án hoặc nhóm chưa ghi chữ.')
  })

  it('màn xếp nhóm giữ mỗi đáp án đúng một nhóm', () => {
    const game = load('sort-land-water-animals')
    const round = game.content.rounds[0]
    const added = addChoice(game, 0)
    const moved = setZone(added, 0, round.choices[0].id, round.zones![1].id)
    const answer = moved.answerKey.rounds[0]
    if (!('placements' in answer)) throw new Error('SORT')
    expect(answer.placements.map((p) => p.choiceId)).toEqual(moved.content.rounds[0].choices.map((c) => c.id))
    expect(answer.placements[0].zoneId).toBe(round.zones![1].id)
  })

  it('đổi thứ tự câu: đáp án đi theo câu và id theo vị trí', () => {
    const game = load('rabbit-pick-carrots')
    const moved = moveRound(game, 1, 0)
    expect(moved.content.rounds[0].prompt).toBe(game.content.rounds[1].prompt)
    expect(moved.content.rounds.map((round) => round.id)).toEqual(['r1', 'r2', 'r3'])
    expect(moved.answerKey.rounds[0]).toEqual({ ...game.answerKey.rounds[1], roundId: 'r1' })
  })

  it('chặn hai đáp án trùng chữ', () => {
    const game = load('rabbit-pick-carrots')
    game.content.rounds[0].choices[1].label = ' 1 '
    expect(draftProblem(game)).toBe('Câu 1: có hai đáp án hoặc hai nhóm trùng chữ.')
  })

  it('tên hình khớp danh mục của backend', () => {
    const catalog: { id: string; label: string }[] = JSON.parse(readFileSync(join(repo, 'main/resources/cpf/asset-catalog.json'), 'utf8')).assets
    const expected = catalog.filter((a) => !a.id.startsWith('music.'))
    expect(CPF_ASSET_NAMES).toEqual(Object.fromEntries(expected.map((a) => [a.id, a.label.replace(/\s*\(.*\)$/, '')])))
  })
})

const renderWorkspace = () => {
  const cpf = load('rabbit-pick-carrots')
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <CpfWorkspace game={{ gameId: 'g1', gameType: 'CUSTOM', status: 'DRAFT', cpf } as unknown as CpfGameResponse} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return cpf
}

describe('CpfWorkspace: xuất bản', () => {
  it('báo rõ trò chơi tự do chưa xuất bản được thay vì chỉ thiếu nút', () => {
    renderWorkspace()
    expect(screen.getByText(/Trò chơi tự do chưa xuất bản được/)).toBeInTheDocument()
  })
})

const titleBox = () => screen.getByRole('textbox', { name: 'Tên trò chơi' })
const late = (cpf: CpfGame, title: string) => ({ gameId: 'g1', gameType: 'CUSTOM', cpf: { ...cpf, metadata: { ...cpf.metadata, title } } })
const autosaved = () => waitFor(() => expect(saveCpfGame).toHaveBeenCalled(), { timeout: 5000 })
const pastAutosave = () => new Promise((resolve) => setTimeout(resolve, 2500))

describe('CpfWorkspace: cùng cách dùng với trình sửa 10 loại game', () => {
  it('mở vào form sửa và tự lưu đúng nội dung đã đổi', async () => {
    const user = userEvent.setup()
    const cpf = renderWorkspace()
    expect(screen.getByLabelText('Câu hỏi')).toHaveValue(cpf.content.rounds[0].prompt)

    await user.clear(screen.getByLabelText('Câu hỏi'))
    await user.type(screen.getByLabelText('Câu hỏi'), 'Củ nào số 5?')
    await user.click(screen.getByRole('radio', { name: 'Đáp án 3 đúng' }))
    expect(screen.getByRole('button', { name: 'Tạo lại' })).toBeDisabled()
    expect(chat.current!.blockedReason).not.toBeNull()
    await autosaved()

    const [, saved] = vi.mocked(saveCpfGame).mock.calls[0]
    expect(saved.content.rounds[0].prompt).toBe('Củ nào số 5?')
    expect(saved.answerKey.rounds[0]).toEqual({ roundId: 'r1', correctChoiceIds: ['c3'] })
    expect(saved.rules).toEqual(cpf.rules)
  })

  it('còn lỗi thì không tự lưu và báo lý do', async () => {
    const user = userEvent.setup()
    renderWorkspace()
    await user.clear(screen.getByLabelText('Câu hỏi'))
    expect(screen.getByRole('alert')).toHaveTextContent('Câu 1: câu hỏi còn trống.')
    await pastAutosave()
    expect(saveCpfGame).not.toHaveBeenCalled()
  })

  it('máy chủ từ chối thì giữ phần đang sửa và hiện lý do, không tự thử lại', async () => {
    vi.mocked(saveCpfGame).mockRejectedValue(new Error('x'))
    const user = userEvent.setup()
    const cpf = renderWorkspace()
    await user.type(titleBox(), ' mới')
    await autosaved()
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await pastAutosave()
    expect(saveCpfGame).toHaveBeenCalledTimes(1)
    expect(titleBox()).toHaveValue(cpf.metadata.title + ' mới')
  })

  it('AI trả lời sau khi cô đã sửa tay thì không đè lên phần đang sửa', async () => {
    const user = userEvent.setup()
    const cpf = renderWorkspace()
    act(() => chat.current!.onSending())
    await user.type(titleBox(), ' mới')
    act(() => {
      chat.current!.onRevised(late(cpf, 'Bản AI'))
    })
    expect(titleBox()).toHaveValue(cpf.metadata.title + ' mới')
  })

  it('AI chat trả lời sau khi đã tạo lại thì không đè bản tạo lại; bỏ bản AI về bản đã lưu', async () => {
    const user = userEvent.setup()
    const cpf = renderWorkspace()
    act(() => chat.current!.onSending())
    act(() => {
      regenerate.preview!(late(cpf, 'Bản tạo lại'))
    })
    act(() => {
      chat.current!.onRevised(late(cpf, 'Bản chat trễ'))
    })
    expect(titleBox()).toHaveValue('Bản tạo lại')
    await user.click(screen.getByRole('button', { name: 'Bỏ bản sửa' }))
    expect(titleBox()).toHaveValue(cpf.metadata.title)
  })

  it('rời trang trong lúc chờ tự lưu thì lưu ngay', async () => {
    vi.mocked(saveCpfGame).mockResolvedValue({} as CpfGameResponse)
    const user = userEvent.setup()
    renderWorkspace()
    await user.type(titleBox(), ' mới')
    cleanup()
    expect(saveCpfGame).toHaveBeenCalledTimes(1)
  })

  it('tạo lại toàn bộ thì chờ bấm Lưu bản nháp, không tự lưu', async () => {
    const user = userEvent.setup()
    const cpf = renderWorkspace()
    act(() => {
      regenerate.preview!(late(cpf, 'Bản AI'))
    })
    expect(titleBox()).toHaveValue('Bản AI')
    await pastAutosave()
    expect(saveCpfGame).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }))
    expect(vi.mocked(saveCpfGame).mock.calls[0][1].metadata.title).toBe('Bản AI')
  })

  it('Preview mở đúng câu đang chọn', async () => {
    const user = userEvent.setup()
    const cpf = renderWorkspace()
    await user.click(screen.getByRole('button', { name: new RegExp(cpf.content.rounds[1].prompt.replace('?', '\\?')) }))
    await user.click(screen.getByRole('button', { name: 'Preview: Câu 2' }))
    expect(screen.getByText('xem thử: r2')).toBeInTheDocument()
  })

  it('khung thông tin: game thỏ chạy tới không cho vật chọn rơi hay bay', async () => {
    const user = userEvent.setup()
    renderWorkspace()
    await user.click(screen.getByRole('button', { name: /Thông tin trò chơi/ }))
    const motion = screen.getByRole('combobox', { name: 'Chuyển động: Vật để bé chọn' })
    expect(motion).not.toHaveTextContent('Rơi xuống')
    expect(motion).toHaveTextContent('Nhấp nhô')
  })
})

describe('CpfWorkspace: nhạc nền', () => {
  it('cô chọn không nhạc thì lưu music.none, và bản AI sửa sau đó vẫn giữ lựa chọn', async () => {
    const user = userEvent.setup()
    const cpf = renderWorkspace()
    await user.click(screen.getByRole('button', { name: /Thông tin trò chơi/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Nhạc nền' }), 'none')
    // AI trả lời trước khi tự lưu: bản đang mở (đã chọn nhạc) phải truyền sang bản AI.
    act(() => { chat.current!.onSending() })
    act(() => { chat.current!.onRevised(late(cpf, 'Bản AI')) })
    expect(titleBox()).toHaveValue('Bản AI')
    await autosaved()
    expect(vi.mocked(saveCpfGame).mock.calls[0][1].world.musicId).toBe('music.none')
  })
})
