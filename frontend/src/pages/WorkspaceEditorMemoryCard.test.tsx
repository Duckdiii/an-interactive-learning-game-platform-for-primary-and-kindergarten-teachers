import { openQuestionSettings } from '../test/editorQuestionSettings'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getMockGame, resetMockGames, saveMockGame } from '../test/mock/mockGames'
import { setMockScenario } from '../test/mock/mockRuntime'
import { loginAsTeacher, renderWithProviders } from '../test/renderWithApp'
import type { MemoryCardQuestion } from '../types/game-dsl.types'
import WorkspaceEditor from './WorkspaceEditor'
import { autosaved } from '../test/autosave'

// Canvas không có trong jsdom: mock react-konva thành DOM thường (xem PlayTestPanel.test.tsx) để mở màn chơi thử được trong test.
vi.mock('react-konva', () => ({
  Stage: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Layer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Group: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Rect: () => null,
  Text: ({ text }: { text?: string }) => <span>{text}</span>,
  Image: () => null,
  Line: () => null,
}))
vi.mock('use-image', () => ({ default: () => [undefined, 'loading'] }))
vi.mock('howler', () => ({ Howl: class { play = vi.fn(); stop = vi.fn(); unload = vi.fn() } }))

// Form sửa câu MEMORY_CARD (mock-game-6). Câu 1 có 3 cặp: cat, dog, bird. Câu 2 có 4 cặp: fish, duck, cow, pig. Câu 3 có 2 cặp: red, blue.
const MEMORY_ID = 'mock-game-6'
const UNSAFE = 'Nội dung chỉnh sửa của giáo viên chưa đạt chuẩn an toàn học đường dành cho trẻ nhỏ. Vui lòng điều chỉnh lại từ ngữ.'

const pairsGroup = () => screen.getByRole('group', { name: 'Các cặp thẻ' })
const pairItems = () => within(pairsGroup()).getAllByRole('listitem')
const pairItem = (index: number) => pairItems()[index]
const cardBox = (pair: number, kind: 'Chữ trên thẻ' | 'Mô tả hình trên thẻ') => within(pairItem(pair)).getByRole('textbox', { name: new RegExp(`^${kind}`) })
const addButton = () => screen.getByRole('button', { name: 'Thêm cặp' })
const removeButton = (pair: number) => screen.getByRole('button', { name: `Xóa cặp ${pair}` })
const listItems = () => within(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).getAllByRole('button')
import { timingBox } from '../test/editorTiming'
import { stubMockBackend } from '../test/mockBackend'

// Lỗi hiện ngay dưới ô nằm trong khung "Sửa câu"; khối "Sẵn sàng xuất bản?" ở cột phải cũng nhắc lại cùng câu.
const editPane = () => document.getElementById('editor-pane-preview') as HTMLElement
const type = (box: HTMLElement, value: string) => {
  fireEvent.change(box, { target: { value } })
  fireEvent.blur(box)
}

// Nạp sẵn câu 1 với `count` cặp thẻ (mã p1, p2...), mỗi cặp một chữ khác nhau.
function withPairs(count: number) {
  const game = getMockGame(MEMORY_ID)
  const question = game.questions[0] as MemoryCardQuestion

  question.pairs = Array.from({ length: count }, (_, index) => ({ pairId: `p${index + 1}`, content: { text: `thẻ ${index + 1}` } }))
  saveMockGame(MEMORY_ID, game)
}

async function openLoaded() {
  renderWithProviders(<WorkspaceEditor />, `/workspace/editor?gameId=${MEMORY_ID}`)
  await screen.findByRole('textbox', { name: /Tên trò chơi/ })
}

// Nạp sẵn màn chơi thử (kéo theo renderer Canvas) một lần: lần nạp đầu tiên rất chậm khi nhiều file test chạy song song.
beforeAll(async () => {
  await import('../components/editor/PlayTestPanel')
}, 120_000)

let backend: ReturnType<typeof stubMockBackend>

beforeEach(() => {
  backend = stubMockBackend()
  loginAsTeacher()
  resetMockGames()
})
afterEach(() => {
  backend.restore()
  vi.stubEnv('VITE_MOCK_LATENCY_MS', '0')
  setMockScenario('normal')
  localStorage.clear()
  vi.clearAllMocks()
})

describe('form sửa câu MEMORY_CARD', () => {
  it('không còn thông báo "chưa có form"; hiện đúng 3 cặp thẻ của câu 1, mỗi cặp một mặt thẻ (chữ, mô tả hình), kèm trường chung', async () => {
    await openLoaded()

    expect(screen.queryByText('Loại game này chưa có form sửa chi tiết')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sửa câu 1' })).toBeInTheDocument()
    expect(pairItems()).toHaveLength(3)
    expect(cardBox(0, 'Chữ trên thẻ')).toHaveValue('cat')
    expect(cardBox(2, 'Chữ trên thẻ')).toHaveValue('bird')
    expect(cardBox(0, 'Mô tả hình trên thẻ')).toHaveValue('')
    openQuestionSettings('audio')
    expect(screen.getByRole('textbox', { name: /^Lời đọc/ })).toHaveValue('Tìm hai thẻ giống nhau')
    expect(timingBox(/Thời gian trả lời/)).toHaveValue('30')
    expect(timingBox(/^Điểm/)).toHaveValue('10')
  })

  it('chọn câu khác thì form đổi theo (câu 2 có 4 cặp, câu 3 có 2 cặp)', async () => {
    await openLoaded()
    fireEvent.click(listItems()[1])
    expect(pairItems()).toHaveLength(4)
    expect(cardBox(3, 'Chữ trên thẻ')).toHaveValue('pig')

    fireEvent.click(listItems()[2])
    expect(pairItems()).toHaveLength(2)
    expect(cardBox(1, 'Chữ trên thẻ')).toHaveValue('blue')
  })

  it('sửa chữ một thẻ: danh sách câu cập nhật và hiện "Chưa lưu"', async () => {
    await openLoaded()
    type(cardBox(0, 'Chữ trên thẻ'), 'kitten')

    await waitFor(() => expect(listItems()[0]).toHaveTextContent('kitten'))
    expect(screen.getByText('Sắp tự lưu...')).toBeInTheDocument()
  })

  // Hai test nhẹ thay cho một test dài: dữ liệu được nạp sẵn sát giới hạn nên mỗi test chỉ cần MỘT lần bấm (trước đây 11 lần bấm liên tiếp trên form 8 cặp quá hạn khi máy bận).
  it('đủ 8 cặp thì nút Thêm khóa kèm lời giải thích (bấm thêm từ 7 cặp)', async () => {
    withPairs(7)
    await openLoaded()
    expect(addButton()).toBeEnabled()

    fireEvent.click(addButton())

    expect(pairItems()).toHaveLength(8)
    expect(addButton()).toBeDisabled()
    expect(screen.getByText('Đã đủ 8 cặp, không thêm được nữa.')).toBeInTheDocument()
  })

  it('còn 2 cặp thì nút Xóa khóa kèm lời giải thích (xóa từ 3 cặp)', async () => {
    await openLoaded()
    expect(pairItems()).toHaveLength(3)
    expect(removeButton(1)).toBeEnabled()

    fireEvent.click(removeButton(3))

    expect(pairItems()).toHaveLength(2)
    expect(removeButton(1)).toBeDisabled()
    expect(screen.getByText('Cần giữ ít nhất 2 cặp.')).toBeInTheDocument()
  })

  it('cặp mới còn trống: báo "cần chữ hoặc mô tả hình" và danh sách đánh dấu "Cần sửa"', async () => {
    await openLoaded()
    fireEvent.click(addButton())

    expect(within(pairItem(3)).getAllByText(/cần có chữ hoặc mô tả hình/i).length).toBeGreaterThan(0)
    expect(listItems()[0]).toHaveTextContent('Cần sửa')
    // Cả hai ô của thẻ đó được đánh dấu không hợp lệ cho trình đọc màn hình.
    expect(cardBox(3, 'Chữ trên thẻ')).toHaveAttribute('aria-invalid', 'true')
    expect(cardBox(3, 'Mô tả hình trên thẻ')).toHaveAttribute('aria-invalid', 'true')
    expect(cardBox(0, 'Chữ trên thẻ')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('chữ đang gõ dở đi theo ĐÚNG cặp khi xóa cặp đứng trước (khóa theo mã cặp, không theo vị trí)', async () => {
    await openLoaded()
    fireEvent.change(cardBox(1, 'Chữ trên thẻ'), { target: { value: 'dogg' } })
    fireEvent.click(removeButton(1))

    expect(pairItems()).toHaveLength(2)
    expect(cardBox(0, 'Chữ trên thẻ')).toHaveValue('dogg')
    expect(cardBox(1, 'Chữ trên thẻ')).toHaveValue('bird')
  })

  it('mặt thẻ là chữ HOẶC mô tả hình: chỉ cần một trong hai thì hết lỗi', async () => {
    await openLoaded()
    fireEvent.click(addButton())
    type(cardBox(3, 'Mô tả hình trên thẻ'), 'con mèo ngồi trên ghế')

    await waitFor(() => expect(within(pairItem(3)).queryAllByText(/cần có chữ hoặc mô tả hình/i)).toHaveLength(0))
    expect(listItems()[0]).not.toHaveTextContent('Cần sửa')
  })

  it('không cho trùng: hai cặp cùng chữ bị báo ngay và bấm Lưu bị chặn, kho không đổi', async () => {
    await openLoaded()
    type(cardBox(1, 'Chữ trên thẻ'), 'cat')

    expect(await within(editPane()).findByText(/bị trùng nhau/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Xem lỗi' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa lưu được')
    expect(getMockGame(MEMORY_ID).questions[0]).toMatchObject({ pairs: [{ content: { text: 'cat' } }, { content: { text: 'dog' } }, { content: { text: 'bird' } }] })
  })

  it('so trùng mặt thẻ: bỏ khoảng trắng đầu cuối và khoảng trắng thừa, không phân biệt hoa thường, GIỮ dấu tiếng Việt', async () => {
    await openLoaded()
    type(cardBox(1, 'Chữ trên thẻ'), '  CAT ')
    expect(await within(editPane()).findByText(/bị trùng nhau/)).toBeInTheDocument()

    // Khác dấu thì là hai từ khác nhau: "cát" không trùng "cat".
    type(cardBox(1, 'Chữ trên thẻ'), 'cát')
    await waitFor(() => expect(screen.queryByText(/bị trùng nhau/)).not.toBeInTheDocument())
  })

  it('chữ quá 100 ký tự bị báo ngay dưới đúng ô', async () => {
    await openLoaded()
    type(cardBox(0, 'Chữ trên thẻ'), 'a'.repeat(101))

    expect(await within(editPane()).findByText(/tối đa 100 ký tự/)).toBeInTheDocument()
  })

  it('từ ngữ chưa phù hợp (UC-05 2a): giữ nguyên nội dung cũ trong danh sách, hiện đúng câu của SRS', async () => {
    await openLoaded()
    type(cardBox(0, 'Chữ trên thẻ'), 'cảnh máu me')

    expect((await screen.findAllByText(new RegExp(UNSAFE.slice(0, 40)), {}, { timeout: 5000 })).length).toBeGreaterThan(0)
    expect(listItems()[0]).toHaveTextContent('cat')
    expect(cardBox(0, 'Chữ trên thẻ')).toHaveValue('cảnh máu me')
  })

  it('thời gian trả lời: 135 giây do Backend sinh ra (mầm non) giữ nguyên khi chưa sửa; giáo viên nhập 130 thì bị báo (tối đa 120 theo SRS)', async () => {
    // Backend đặt 90 x 1,5 = 135 giây cho MEMORY_CARD mầm non: hợp lệ theo DSL (5 đến 600) nên giữ nguyên nếu giáo viên không đụng tới.
    const game = getMockGame(MEMORY_ID)

    game.questions[0].timeLimitSeconds = 135
    saveMockGame(MEMORY_ID, game)

    await openLoaded()
    openQuestionSettings()
    const time = timingBox(/Thời gian trả lời/)

    expect(time).toHaveValue('135')
    // Chờ danh sách câu dựng xong rồi mới khẳng định không có lỗi (tránh đúng một cách rỗng).
    await waitFor(() => expect(listItems()[0]).toHaveTextContent('cat'))
    expect(screen.queryByText(/tối đa 120/)).not.toBeInTheDocument()
    expect(listItems()[0]).not.toHaveTextContent('Cần sửa')

    type(time, '130')

    expect((await screen.findAllByText(/120/)).length).toBeGreaterThan(0)
  })

  it('game có thời gian 135 giây do Backend sinh: chỉ sửa chữ một thẻ rồi Lưu vẫn thành công và thời gian 135 giây được giữ nguyên', async () => {
    const game = getMockGame(MEMORY_ID)

    game.questions[0].timeLimitSeconds = 135
    saveMockGame(MEMORY_ID, game)

    await openLoaded()
    type(cardBox(0, 'Chữ trên thẻ'), 'kitten')
    await waitFor(() => expect(listItems()[0]).toHaveTextContent('kitten'))
    await waitFor(() => expect(screen.queryByText('Đang áp dụng chỉnh sửa...')).not.toBeInTheDocument())

    await autosaved()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(getMockGame(MEMORY_ID).questions[0]).toMatchObject({ timeLimitSeconds: 135, pairs: [{ content: { text: 'kitten' } }, { content: { text: 'dog' } }, { content: { text: 'bird' } }] })
  })

  it('lưu: nội dung đã sửa (cặp mới có mã p4, bỏ khoảng trắng thừa) được ghi vào kho', async () => {
    await openLoaded()
    fireEvent.click(addButton())
    type(cardBox(3, 'Chữ trên thẻ'), '  fox  ')
    await waitFor(() => expect(listItems()[0]).toHaveTextContent('4 cặp'))
    await waitFor(() => expect(screen.queryByText('Đang áp dụng chỉnh sửa...')).not.toBeInTheDocument())

    await autosaved()

    expect(getMockGame(MEMORY_ID).questions[0]).toMatchObject({
      pairs: [
        { pairId: 'p1', content: { text: 'cat' } },
        { pairId: 'p2', content: { text: 'dog' } },
        { pairId: 'p3', content: { text: 'bird' } },
        { pairId: 'p4', content: { text: 'fox' } },
      ],
    })
  })

  it('bấm Chơi thử: mở màn chơi thử thành công với đầy đủ renderer', async () => {
    await openLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Chơi thử' }))

    expect(await screen.findByText('Câu 1 trên 3', {}, { timeout: 10_000 })).toBeInTheDocument()
  })
})

describe('MEMORY_CARD: dùng được bằng bàn phím', () => {
  it('Tab tới nút Thêm cặp, bấm Enter thì thêm cặp và tiêu điểm chuyển tới ô chữ của cặp mới, gõ được ngay', async () => {
    const user = userEvent.setup()

    await openLoaded()
    addButton().focus()
    await user.keyboard('{Enter}')

    expect(pairItems()).toHaveLength(4)
    await waitFor(() => expect(cardBox(3, 'Chữ trên thẻ')).toHaveFocus())

    await user.keyboard('fox')
    await waitFor(() => expect(cardBox(3, 'Chữ trên thẻ')).toHaveValue('fox'))
  })

  it('xóa cặp bằng phím Space khi nút đang có tiêu điểm; tiêu điểm không rơi về đầu trang', async () => {
    const user = userEvent.setup()

    await openLoaded()
    await user.click(addButton())
    await waitFor(() => expect(cardBox(3, 'Chữ trên thẻ')).toHaveFocus())
    removeButton(4).focus()
    await user.keyboard(' ')

    expect(pairItems()).toHaveLength(3)
    await waitFor(() => expect(document.body).not.toHaveFocus())
    expect(document.activeElement?.id).toMatch(/^memory-p\d+-text$/)
  })

  it('thứ tự Tab đi theo thứ tự trên màn hình: nút Xóa cặp, chữ trên thẻ, mô tả hình trên thẻ, thẻ mẫu, nút thêm mặt thứ hai, rồi sang cặp kế', async () => {
    const user = userEvent.setup()

    await openLoaded()
    removeButton(1).focus()

    const order: string[] = []

    for (let step = 0; step < 6; step += 1) {
      await user.tab()
      order.push((document.activeElement as HTMLElement).id || (document.activeElement as HTMLElement).getAttribute('aria-label') || '')
    }

    expect(order).toEqual(['memory-p1-text', 'memory-p1-image', 'Lật thẻ mẫu', '', 'Xóa cặp 2', 'memory-p2-text'])
  })

  it('mỗi cặp là một nhóm có tên riêng và mặt thẻ là nhóm con', async () => {
    await openLoaded()

    expect(within(pairsGroup()).getByRole('group', { name: 'Cặp 1' })).toBeInTheDocument()
    expect(within(pairItem(0)).getByRole('group', { name: 'Mặt thẻ' })).toBeInTheDocument()
  })

  it('mỗi cặp có thẻ mẫu giống thẻ bé thấy, bấm để lật xem mặt úp', async () => {
    const user = userEvent.setup()
    await openLoaded()

    const card = within(pairItem(0)).getByRole('button', { name: 'Lật thẻ mẫu' })
    expect(card).toHaveAttribute('aria-pressed', 'false')
    await user.click(card)
    expect(within(pairItem(0)).getByRole('button', { name: 'Lật thẻ mẫu' })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('MEMORY_CARD: bố cục', () => {
  // jsdom không có bố cục thật: độ vừa khít ở 390px được kiểm bằng ảnh chụp trình duyệt.
  it('mặt thẻ chỉ xếp một cột (không dùng lưới hai cột như MATCHING)', async () => {
    await openLoaded()

    expect(pairItem(0).querySelector('.md\\:grid-cols-2')).toBeNull()
  })
})
