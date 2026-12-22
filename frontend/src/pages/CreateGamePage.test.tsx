import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IDEAS } from '../constants/createIdeas'
import { gameTypeLabel } from '../constants/labels'
import { rankGameTypes, suggestGameTypes } from '../services/gameTypeSuggestionService'
import { renderWithProviders } from '../test/renderWithApp'
import type { GameTypeSuggestion } from '../types/game-suggestion.types'
import { buildGenerateRequest } from '../utils/generateRequest'
import { understandGame } from '../services/understandingService'
import type { GameUnderstanding, GameUnderstandingResponse } from '../types/understanding.types'
import CreateGamePage from './CreateGamePage'

// Dịch vụ đề xuất là mock có độ trễ 1 giây; test thay bằng bản không trễ để chạy nhanh và điều khiển được từng trạng thái.
// Bản chơi thử dùng Konva (jsdom không có canvas); test trang chỉ cần biết khung chơi thử có mặt.
vi.mock('../components/editor/preview/LivePreviewPanel', () => ({ default: () => <div data-testid="live-preview" /> }))
vi.mock('../services/gameTypeSuggestionService', async (original) => ({
  ...(await original<typeof import('../services/gameTypeSuggestionService')>()),
  suggestGameTypes: vi.fn(),
}))

vi.mock('../utils/generateRequest', { spy: true })
vi.mock('../services/understandingService', () => ({ understandGame: vi.fn() }))

// Đọc giáo án là việc của máy chủ: test trả thẳng ý tưởng đã nhập (hoặc một ý tưởng mẫu) để đi tiếp tới bước đề xuất.
vi.mock('../hooks/usePrepareLesson', () => ({
  usePrepareLesson: () => ({
    error: null,
    preparing: false,
    prepare: async (input: { idea?: string }) => ({ idea: input.idea ?? 'Ý tưởng rút ra từ giáo án' }),
    reset: () => undefined,
  }),
}))

const mockedSuggest = vi.mocked(suggestGameTypes)
const mockedUnderstand = vi.mocked(understandGame)

beforeEach(() => {
  mockedSuggest.mockReset()
  mockedSuggest.mockImplementation(async (input) => rankGameTypes(input))
})


const renderPage = (path = '/games/new') => renderWithProviders(<CreateGamePage />, path)

const ideaBox = () => screen.getByLabelText('Ý tưởng bài học')
const submit = () => screen.getByRole('button', { name: 'Để AI soạn giúp' })
const random = () => screen.getByRole('button', { name: 'Tạo ngẫu nhiên' })
const cards = () => screen.getAllByRole('button', { name: /^Dùng kiểu này:/ })
// Danh sách kiểu chơi bên trái: mỗi kiểu một nút chọn; kiểu được chọn mới có khung chi tiết và nút "Dùng kiểu này".
const options = () => screen.getAllByRole('radio') as HTMLInputElement[]
const btn = (name: string) => screen.getByRole('button', { name })

const IDEA = 'Đếm số lượng con vật cho các bé'

type User = ReturnType<typeof userEvent.setup>

const SUBJECT_NAME: Record<string, string> = { MATH: 'Toán', VIETNAMESE: 'Tiếng Việt', ENGLISH: 'Tiếng Anh' }
const primaryTrigger = () => screen.getByRole('button', { name: /^Tiểu học/ })

// Chọn khối: Mầm non là nút trực tiếp; Tiểu học mở dropdown ngay tại nút rồi chọn Lớp 1–5.
const chooseGrade = async (user: User, grade: string) => {
  if (grade === 'KINDERGARTEN') return user.click(btn('Mầm non'))
  const trigger = primaryTrigger()
  if (trigger.getAttribute('aria-expanded') !== 'true') await user.click(trigger)
  await user.click(btn(`Lớp ${grade.slice(-1)}`))
}

const pick = async (user: User, grade = 'GRADE_1', subject = 'MATH') => {
  await chooseGrade(user, grade)
  await user.click(btn(SUBJECT_NAME[subject]))
}

const pdf = (name = 'giao-an.pdf', size = 2048) => {
  const file = new File(['x'], name, { type: 'application/pdf' })

  Object.defineProperty(file, 'size', { value: size })

  return file
}

const attachLesson = () => fireEvent.change(document.getElementById('create-file') as HTMLInputElement, { target: { files: [pdf()] } })

// Điền ý tưởng kèm giáo án, bấm Tạo và chờ bước đề xuất hiện đủ thẻ. Không có giáo án thì đường mô tả sang khung chat
// (xem describe "khung chat"), nên bước đề xuất kiểu chơi chỉ còn ở luồng có giáo án hoặc tạo ngẫu nhiên.
// Gửi giáo án đã đính kèm và xác nhận ý tưởng ở bước xem lại để sang bước đề xuất.
const submitLesson = async (user: User) => {
  await user.click(submit())
  await user.click(await screen.findByRole('button', { name: 'Xác nhận ý tưởng và chọn kiểu chơi' }))
}

const toSuggestions = async (user: User, idea = IDEA) => {
  // Giáo án cần có môn và khối: chưa chọn thì chọn mặc định (Lớp 1, Toán).
  if (within(screen.getByRole('group', { name: 'Khối lớp' })).queryByRole('button', { pressed: true }) === null) await chooseGrade(user, 'GRADE_1')
  if (within(screen.getByRole('group', { name: 'Môn học' })).queryByRole('button', { pressed: true }) === null) await user.click(btn('Toán'))
  fireEvent.change(ideaBox(), { target: { value: idea } })
  attachLesson()
  await submitLesson(user)
  await screen.findByRole('heading', { name: 'AI đề xuất kiểu chơi cho bài này' })
  await screen.findAllByRole('button', { name: /^Dùng kiểu này:/ })
}

describe('Tạo game mới: bước mô tả (UC-02)', () => {
  it('có các ô: môn học, khối lớp (nút, tùy chọn), ý tưởng, giáo án, tùy chọn nâng cao (chỉ còn giọng đọc)', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Hôm nay cô muốn dạy gì?' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Môn học' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Khối lớp' })).toBeInTheDocument()
    expect(ideaBox()).toHaveAttribute('maxlength', '2000')
    expect(screen.getByText('Đính kèm giáo án (.docx, .pdf)')).toBeInTheDocument()
    expect(screen.getByText(/Tùy chọn · tối đa 10 MB/)).toBeInTheDocument()
    expect(screen.queryByText('*')).toBeNull()

    await user.click(screen.getByText('Tùy chọn giọng đọc'))
    expect(screen.getByLabelText('Giọng đọc vùng miền')).toHaveValue('NORTH')
    expect(screen.getByLabelText('Giọng đọc')).toHaveValue('FEMALE')
    expect(screen.queryByLabelText('Loại trò chơi')).toBeNull()
  })

  it('nút môn và khối chỉ có giá trị hợp lệ của API; bấm "Tiểu học" mở dropdown Lớp 1–5 ngay tại nút', async () => {
    const user = userEvent.setup()
    renderPage()
    const subjects = within(screen.getByRole('group', { name: 'Môn học' }))
    const grades = within(screen.getByRole('group', { name: 'Khối lớp' }))

    expect(subjects.getAllByRole('button').map((b) => b.textContent)).toEqual(['Toán', 'Tiếng Việt', 'Tiếng Anh'])
    expect(grades.getAllByRole('button').map((b) => b.textContent)).toEqual(['Mầm non', 'Tiểu học'])
    expect(screen.queryByRole('group', { name: 'Chọn lớp Tiểu học' })).toBeNull()

    await user.click(primaryTrigger())

    const menu = within(screen.getByRole('group', { name: 'Chọn lớp Tiểu học' }))
    expect(menu.getAllByRole('button').map((b) => b.textContent)).toEqual(['Lớp 1', 'Lớp 2', 'Lớp 3', 'Lớp 4', 'Lớp 5'])

    await user.click(btn('Mầm non'))
    expect(screen.queryByRole('group', { name: 'Chọn lớp Tiểu học' })).toBeNull()
  })

  it('mở dropdown "Tiểu học" mà chưa chọn lớp cụ thể thì coi như chưa xác định khối: giáo án chưa gửi được', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(primaryTrigger())
    await user.click(btn('Toán'))
    fireEvent.change(ideaBox(), { target: { value: 'Bài học về các con vật quen thuộc' } })
    attachLesson()
    await user.click(submit())

    expect(await screen.findByText('Hãy chọn môn học và khối lớp trước khi đọc giáo án.')).toBeInTheDocument()
    expect(mockedSuggest).not.toHaveBeenCalled()
  })

  it('bấm Để AI soạn giúp khi chưa có ý tưởng: báo lỗi ở ô ý tưởng, chuyển tiêu điểm tới đó và xóa lỗi khi gõ', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(submit())
    expect(ideaBox()).toHaveAttribute('aria-invalid', 'true')
    expect(ideaBox()).toHaveAccessibleDescription(/ít nhất 10 ký tự/)
    await waitFor(() => expect(ideaBox()).toHaveFocus())
    expect(mockedSuggest).not.toHaveBeenCalled()

    await user.type(ideaBox(), 'a')
    expect(ideaBox()).not.toHaveAttribute('aria-invalid')
  })

  it('bấm thẻ gợi ý sau khi bị báo thiếu ý tưởng thì lỗi biến mất', async () => {
    const user = userEvent.setup()
    renderPage()
    await pick(user, 'KINDERGARTEN', 'MATH')
    await user.click(submit())
    expect(ideaBox()).toHaveAttribute('aria-invalid', 'true')

    await user.click(screen.getByRole('button', { name: /Đếm đồ vật từ 1 đến 5/ }))

    expect(ideaBox()).not.toHaveAttribute('aria-invalid')
  })

  it('ý tưởng quá ngắn (dưới 10 ký tự) bị từ chối, đủ 10 ký tự thì sang bước đề xuất', async () => {
    const user = userEvent.setup()
    renderPage()

    fireEvent.change(ideaBox(), { target: { value: 'Quá ngắn' } })
    await user.click(submit())
    expect(ideaBox()).toHaveAttribute('aria-invalid', 'true')

    await toSuggestions(user)
  })

  it('AI đoán khối lớp và môn từ mô tả, có nhãn "AI đoán, bấm để sửa"; giáo viên sửa thì nhãn mất và lựa chọn được giữ', async () => {
    const user = userEvent.setup()
    renderPage()

    fireEvent.change(ideaBox(), { target: { value: 'Phép cộng trong phạm vi 10 cho học sinh lớp 1' } })
    expect(primaryTrigger()).toHaveTextContent('Tiểu học · Lớp 1')
    expect(primaryTrigger()).toHaveAttribute('aria-pressed', 'true')
    expect(btn('Toán')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByText('AI đoán, bấm để sửa')).toHaveLength(2)

    await chooseGrade(user, 'GRADE_3')
    expect(primaryTrigger()).toHaveTextContent('Tiểu học · Lớp 3')
    expect(screen.getAllByText('AI đoán, bấm để sửa')).toHaveLength(1)

    fireEvent.change(ideaBox(), { target: { value: 'Bài khác hẳn về lớp 2 môn tiếng Anh' } })
    expect(primaryTrigger()).toHaveTextContent('Tiểu học · Lớp 3') // giáo viên đã chọn tay nên không bị AI ghi đè
    expect(btn('Tiếng Anh')).toHaveAttribute('aria-pressed', 'true')
  })

  it('chưa nhập mô tả thì không nút môn/khối nào được chọn và không có nhãn "AI đoán"', () => {
    renderPage()

    for (const name of ['Toán', 'Tiếng Việt', 'Tiếng Anh', 'Mầm non', 'Tiểu học']) {
      expect(btn(name)).toHaveAttribute('aria-pressed', 'false')
    }
    expect(screen.queryByText('AI đoán, bấm để sửa')).toBeNull()
  })

  it('bấm lại lớp đang chọn trong dropdown là chủ động để trống: AI không tự điền lại ô đó, ô kia vẫn do AI đoán', async () => {
    const user = userEvent.setup()
    renderPage()
    fireEvent.change(ideaBox(), { target: { value: 'Phép cộng cho học sinh lớp 2' } })
    expect(primaryTrigger()).toHaveTextContent('Tiểu học · Lớp 2')

    await chooseGrade(user, 'GRADE_2')
    fireEvent.change(ideaBox(), { target: { value: 'Phép cộng cho học sinh lớp 3' } })

    expect(primaryTrigger()).toHaveTextContent('Tiểu học')
    expect(primaryTrigger()).toHaveAttribute('aria-pressed', 'false')
    expect(btn('Toán')).toHaveAttribute('aria-pressed', 'true')
  })

  it('câu ví dụ trong ô mô tả khớp với lựa chọn (không còn ghi "lớp 1" khi chọn Mầm non)', async () => {
    const user = userEvent.setup()
    renderPage()

    await pick(user, 'KINDERGARTEN', 'MATH')

    const placeholder = ideaBox().getAttribute('placeholder') ?? ''
    expect(placeholder).toMatch(/^Ví dụ: /)
    expect(placeholder).not.toMatch(/lớp 1/i)
  })

  it('từ Trang chủ (?idea=&grade=&subject=) ô mô tả, khối lớp và môn được điền sẵn; giá trị lạ bị bỏ qua', () => {
    renderPage('/games/new?idea=Đếm%20số%20từ%201%20đến%205&grade=KINDERGARTEN&subject=KHONG_CO')

    expect(ideaBox()).toHaveValue('Đếm số từ 1 đến 5')
    expect(btn('Mầm non')).toHaveAttribute('aria-pressed', 'true')
    expect(btn('Toán')).toHaveAttribute('aria-pressed', 'true') // môn lạ bị bỏ, AI đoán từ chữ "đếm số"
  })

  it('từ nút "Tạo ngẫu nhiên" ở Trang chủ (?random=1) tiêu điểm vào nút khối lớp đầu tiên', async () => {
    renderPage('/games/new?random=1')

    await waitFor(() => expect(btn('Mầm non')).toHaveFocus())
  })
})

describe('Tạo game mới: cột gợi ý và thanh bước', () => {
  it('chưa chọn môn và khối thì nhắc chọn; chọn đủ thì tiêu đề và 4 thẻ đổi theo môn × nhóm khối', async () => {
    const user = userEvent.setup()
    renderPage()
    expect(screen.getByRole('heading', { name: 'Chọn môn và khối để xem gợi ý' })).toBeInTheDocument()
    expect(screen.getByText(/Mẹo: nêu đối tượng/)).toBeInTheDocument()

    await user.click(btn('Toán'))
    expect(screen.getByRole('heading', { name: 'Chọn môn và khối để xem gợi ý' })).toBeInTheDocument()

    await user.click(btn('Mầm non'))
    const panel = within(screen.getByRole('complementary'))
    expect(panel.getByRole('heading', { name: 'Gợi ý cho Toán · Mầm non' })).toBeInTheDocument()
    expect(panel.getAllByRole('button')).toHaveLength(4)
    expect(panel.getByRole('button', { name: /Nhiều hơn, ít hơn/ })).toBeInTheDocument()

    await user.click(btn('Tiếng Việt'))
    await chooseGrade(user, 'GRADE_3')
    expect(panel.getByRole('heading', { name: 'Gợi ý cho Tiếng Việt · Lớp 3' })).toBeInTheDocument()
    expect(panel.getByRole('button', { name: new RegExp(IDEAS.VIETNAMESE.UPPER[0].title) })).toBeInTheDocument()
  })

  it('bấm một thẻ ý tưởng điền "tiêu đề: mô tả" vào ô mô tả trống và đưa tiêu điểm về ô', async () => {
    const user = userEvent.setup()
    renderPage()
    await pick(user, 'KINDERGARTEN', 'MATH')

    await user.click(screen.getByRole('button', { name: /Nhiều hơn, ít hơn/ }))

    expect(ideaBox()).toHaveValue('Nhiều hơn, ít hơn: So sánh hai nhóm đồ vật')
    expect(ideaBox()).toHaveFocus()
  })

  it('ô mô tả đã có chữ thì thẻ ý tưởng nối thêm dòng mới, không xóa chữ cô đã gõ', async () => {
    const user = userEvent.setup()
    renderPage()
    await pick(user, 'KINDERGARTEN', 'MATH')
    fireEvent.change(ideaBox(), { target: { value: 'Chữ cô đã gõ  ' } })

    await user.click(screen.getByRole('button', { name: /Nhiều hơn, ít hơn/ }))

    expect(ideaBox()).toHaveValue('Chữ cô đã gõ\nNhiều hơn, ít hơn: So sánh hai nhóm đồ vật')
  })

  it('bấm "Tiểu học" mở dropdown Lớp 1–5 ngay tại nút; nhấn Escape hoặc chọn lớp sẽ đóng dropdown', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(primaryTrigger())

    expect(primaryTrigger()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('group', { name: 'Chọn lớp Tiểu học' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(primaryTrigger()).toHaveAttribute('aria-expanded', 'false')
    expect(primaryTrigger()).toHaveFocus()

    await user.click(primaryTrigger())
    await user.click(btn('Lớp 3'))
    expect(primaryTrigger()).toHaveAttribute('aria-expanded', 'false')
    expect(primaryTrigger()).toHaveTextContent('Tiểu học · Lớp 3')
  })

  it('thanh bước có 3 ô theo thứ tự thật của app và ô hiện tại có aria-current="step"', async () => {
    const user = userEvent.setup()
    renderPage()
    const steps = within(screen.getByRole('list', { name: 'Các bước tạo trò chơi' }))

    expect(steps.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['1Mô tả bài học', '2Xem lại trước khi tạo', '3AI soạn'])
    expect(steps.getByText('Mô tả bài học').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(document.querySelectorAll('[aria-current="step"]')).toHaveLength(1)

    await toSuggestions(user)

    expect(steps.getByText('Xem lại trước khi tạo').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(steps.getByText('Mô tả bài học').closest('li')).not.toHaveAttribute('aria-current')
    expect(document.querySelectorAll('[aria-current="step"]')).toHaveLength(1)
  })

  it('nút "‹" là liên kết về trang chủ', () => {
    renderPage()

    expect(screen.getByRole('link', { name: 'Quay lại trang chủ' })).toHaveAttribute('href', '/dashboard')
  })

  it('dưới tiêu đề bước đề xuất có dòng "Môn · Khối · mô tả" để cô biết AI đang đề xuất cho bài nào', async () => {
    const user = userEvent.setup()
    renderPage()
    await chooseGrade(user, 'GRADE_2')
    fireEvent.change(ideaBox(), { target: { value: 'Từ vựng tiếng Anh về màu sắc' } })
    attachLesson()
    await submitLesson(user)
    await screen.findAllByRole('button', { name: /^Dùng kiểu này:/ })

    expect(screen.getByText('Tiếng Anh · Lớp 2 · Từ vựng tiếng Anh về màu sắc')).toBeInTheDocument()
  })
})

describe('Tạo game mới: giáo án', () => {
  it('giáo án sai định dạng bị từ chối bằng câu của UC-02, tệp quá lớn bị từ chối, tệp đúng được nhận', async () => {
    const user = userEvent.setup()
    renderPage()
    const input = screen.getByLabelText('Đính kèm giáo án (.docx, .pdf)')
    const idea = screen.getByLabelText('Ý tưởng bài học')
    fireEvent.change(idea, { target: { value: 'Ôn các hình cơ bản cho lớp' } })

    fireEvent.change(input, { target: { files: [pdf('ghi-chu.txt')] } })
    expect(await screen.findByRole('alert')).toHaveTextContent(/Tệp giáo án phải là \.docx hoặc \.pdf/)
    expect(input).toHaveAccessibleDescription(/Tệp giáo án phải là \.docx hoặc \.pdf/)
    expect(idea).toHaveValue('Ôn các hình cơ bản cho lớp')

    fireEvent.change(input, { target: { files: [pdf('lon.pdf', 11 * 1024 * 1024)] } })
    expect(await screen.findByText(/vượt quá dung lượng cho phép/)).toBeInTheDocument()

    fireEvent.change(input, { target: { files: [pdf('giao-an-toan.pdf', 2048)] } })
    expect((await screen.findAllByText('giao-an-toan.pdf')).length).toBeGreaterThan(0)
    expect(screen.queryByText(/vượt quá dung lượng cho phép/)).toBeNull()
    expect(random()).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /Bỏ tệp/ }))
    expect(screen.queryByText('giao-an-toan.pdf')).toBeNull()
  })

  it('có giáo án hợp lệ thì không cần ý tưởng vẫn sang bước đề xuất (UC-02 luồng 3a)', async () => {
    const user = userEvent.setup()
    renderPage()

    await pick(user)
    fireEvent.change(document.getElementById('create-file') as HTMLInputElement, {
      target: { files: [pdf()] },
    })
    await submitLesson(user)

    expect(await screen.findByRole('heading', { name: 'AI đề xuất kiểu chơi cho bài này' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Ý tưởng bài học')).toBeNull() // đã rời bước mô tả
  })
})

describe('Tạo game mới: AI đề xuất loại game', () => {
  it.each([['KINDERGARTEN', 'Tìm hình khác loại'], ['GRADE_1', 'Tìm từ khác loại']])('%s chọn sẵn "%s"', async (grade, choice) => {
    const [first] = rankGameTypes({ idea: IDEA, gradeLevel: 'GRADE_1', subject: 'MATH' })
    mockedSuggest.mockResolvedValue([{ ...first, type: 'ODD_ONE_OUT' }])
    const user = userEvent.setup()
    renderPage()
    await pick(user, grade, 'MATH')
    await toSuggestions(user)
    await user.click(cards()[0])

    expect(screen.getByRole('radio', { name: choice })).toBeChecked()
  })

  it('mỗi lần hiện tối đa 3 kiểu trong danh sách; kiểu đầu "Phù hợp nhất" và đang chọn, khung bên phải có lý do, cách chơi và đúng một nút "Dùng kiểu này"; không còn ô tick', async () => {
    const user = userEvent.setup()
    renderPage()

    await toSuggestions(user)

    const all = options()
    expect(all).toHaveLength(Math.min(3, rankGameTypes({ idea: IDEA, gradeLevel: '', subject: '' }).length))
    expect(all[0]).toBeChecked()
    expect(all.slice(1).every((option) => !option.checked)).toBe(true)
    expect(screen.getAllByText('Phù hợp nhất')).toHaveLength(1)
    expect(screen.queryByText('Lựa chọn khác')).toBeNull()
    expect(screen.getAllByText(/Cách chơi:/)).toHaveLength(1)
    expect(cards()).toHaveLength(1)
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Chơi thử mẫu' })).toHaveAttribute('aria-haspopup', 'dialog')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('desktop giữ các thao tác chọn kiểu trong cùng thanh ghim', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })))
    try {
      const user = userEvent.setup()
      renderPage()
      await toSuggestions(user)

      const actions = within(screen.getByRole('group', { name: 'Thao tác chọn kiểu chơi' }))
      expect(actions.getByRole('button', { name: 'Xem kiểu khác' })).toBeInTheDocument()
      expect(actions.getByRole('button', { name: 'Sửa mô tả' })).toBeInTheDocument()
      expect(actions.getByRole('button', { name: /^Dùng kiểu này:/ })).toBe(cards()[0])
      expect(screen.getByRole('region', { name: 'Chơi thử kiểu đang chọn' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Chơi thử mẫu' })).not.toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('đóng màn chơi thử trên điện thoại bằng nút hoặc Escape trả về kiểu đã chọn', async () => {
    const user = userEvent.setup()
    renderPage()
    await toSuggestions(user)

    const second = options()[1]
    const label = gameTypeLabel(second.value)
    await user.click(second)
    const open = screen.getByRole('button', { name: 'Chơi thử mẫu' })
    expect(screen.queryByRole('figure')).not.toBeInTheDocument()

    await user.click(open)
    const dialog = screen.getByRole('dialog', { name: `Chơi thử mẫu: ${label}` })
    const close = within(dialog).getByRole('button', { name: 'Đóng' })
    expect(close).toHaveFocus()
    expect(within(dialog).getByRole('figure')).toBeInTheDocument()
    await user.click(close)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(open).toHaveFocus()
    expect(second).toBeChecked()

    await user.click(open)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(open).toHaveFocus()
    expect(second).toBeChecked()
  })

  it('thẻ theo thứ tự độ phù hợp giảm dần; "Xem kiểu khác" lật sang các đề xuất còn lại (không gọi lại AI), không loại nào bị ẩn', async () => {
    mockedSuggest.mockResolvedValue(rankGameTypes({ idea: 'Chữ cái tiếng Việt cho bé', gradeLevel: 'KINDERGARTEN', subject: 'VIETNAMESE' }))
    const user = userEvent.setup()
    renderPage()
    await toSuggestions(user, 'Chữ cái tiếng Việt cho bé')

    const expected = rankGameTypes({ idea: 'Chữ cái tiếng Việt cho bé', gradeLevel: 'KINDERGARTEN', subject: 'VIETNAMESE' }).map((item) => gameTypeLabel(item.type))
    expect(expected.length).toBeGreaterThan(3)
    const label = (option: HTMLInputElement) => gameTypeLabel(option.value)
    const firstPage = options().map(label)

    expect(firstPage).toEqual(expected.slice(0, 3))
    await user.click(screen.getByRole('button', { name: 'Xem kiểu khác' }))
    expect(options().map(label)).toEqual(expected.slice(3, 6))
    // Kiểu đầu trang sau được chọn sẵn nhưng không phải "Phù hợp nhất".
    expect(options()[0]).toBeChecked()
    expect(screen.queryByText('Phù hợp nhất')).toBeNull()
    expect(mockedSuggest).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Xem kiểu khác' }))
    expect(options().map(label)).toEqual(firstPage)
  })

  it('bấm một kiểu trong danh sách thì khung bên phải đổi theo kiểu đó và nút "Dùng kiểu này" cũng đổi; lật trang thì chọn lại kiểu đầu', async () => {
    mockedSuggest.mockResolvedValue(rankGameTypes({ idea: 'Chữ cái tiếng Việt cho bé', gradeLevel: 'KINDERGARTEN', subject: 'VIETNAMESE' }))
    const user = userEvent.setup()
    renderPage()
    await toSuggestions(user, 'Chữ cái tiếng Việt cho bé')

    const second = options()[1]
    const secondLabel = gameTypeLabel(second.value)

    await user.click(second)
    expect(second).toBeChecked()
    expect(options()[0]).not.toBeChecked()
    expect(cards()).toHaveLength(1)
    expect(cards()[0]).toHaveAccessibleName(`Dùng kiểu này: ${secondLabel}`)
    expect(screen.getByRole('heading', { level: 2, name: secondLabel })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Xem kiểu khác' }))
    expect(options()[0]).toBeChecked()
  })

  it('lý do trên thẻ gắn với mục tiêu học (đếm số)', async () => {
    const user = userEvent.setup()
    renderPage()

    await toSuggestions(user, 'Đếm số lượng con vật')

    const all = rankGameTypes({ idea: 'Đếm số lượng con vật', gradeLevel: '', subject: '' })
    const reason = 'Bé nối nhóm 3 con vật với số 3, rèn quan hệ giữa số lượng và chữ số.'
    const page = all.findIndex((item) => item.reason === reason)

    for (let index = 0; index < Math.floor(page / 3); index += 1) await user.click(screen.getByRole('button', { name: 'Xem kiểu khác' }))
    // Lý do chỉ hiện ở khung của kiểu đang chọn: chọn đúng kiểu cần xem.
    await user.click(options().find((option) => option.value === all[page].type) as HTMLInputElement)
    expect(screen.getByText(reason)).toBeInTheDocument()
  })

  it('"Tạo ngẫu nhiên" chưa biết mục tiêu học nên không thẻ nào được nhãn "Phù hợp nhất"', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(random())
    await screen.findAllByRole('button', { name: /^Dùng kiểu này:/ })

    expect(screen.queryByText('Phù hợp nhất')).toBeNull()
  })

  it('bước đề xuất luôn nói rõ đây là gợi ý mẫu vì chưa có endpoint đề xuất thật', async () => {
    const user = userEvent.setup()
    renderPage()

    await toSuggestions(user)

    const step = within(screen.getByRole('region', { name: 'Các kiểu chơi AI đề xuất' }))
    expect(step.getByText(/chưa phải kết quả của AI thật/)).toBeInTheDocument()
  })

  it('đang chờ AI thì hiện khung xương có thông báo cho trình đọc màn hình, chưa có thẻ nào', async () => {
    mockedSuggest.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    renderPage()
    await pick(user)
    fireEvent.change(ideaBox(), { target: { value: IDEA } })
    attachLesson()
    await submitLesson(user)

    expect(await screen.findByText('AI đang chọn loại trò chơi phù hợp...')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: /^Dùng kiểu này:/ })).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Sửa mô tả' })).toBeEnabled()
  })

  it('"Sửa mô tả" giữ nguyên mô tả, khối lớp và môn đã nhập, tiêu điểm về ô mô tả', async () => {
    const user = userEvent.setup()
    renderPage()
    await chooseGrade(user, 'GRADE_2')
    await toSuggestions(user)

    await user.click(screen.getByRole('button', { name: 'Sửa mô tả' }))

    expect(ideaBox()).toHaveValue(IDEA)
    expect(primaryTrigger()).toHaveTextContent('Tiểu học · Lớp 2')
    await waitFor(() => expect(ideaBox()).toHaveFocus())
  })

  it.each([
    ['nút ‹ ở đầu trang', 'Quay lại bước Mô tả bài học'],
    ['bước 1 trên thanh tiến trình', /^Mô tả bài học/],
  ])('ở bước chọn kiểu chơi, bấm %s cũng quay về bước mô tả và giữ dữ liệu', async (_, name) => {
    const user = userEvent.setup()
    renderPage()
    await chooseGrade(user, 'GRADE_2')
    await toSuggestions(user)

    await user.click(screen.getByRole('button', { name }))

    expect(ideaBox()).toHaveValue(IDEA)
    expect(primaryTrigger()).toHaveTextContent('Tiểu học · Lớp 2')
  })

  it('"Tạo ngẫu nhiên" cũng sang bước đề xuất và nói rõ AI sẽ chọn chủ đề', async () => {
    const user = userEvent.setup()
    renderPage()
    await pick(user, 'GRADE_1', 'MATH')

    await user.click(random())

    await screen.findAllByRole('button', { name: /^Dùng kiểu này:/ })
    expect(screen.getByText(/AI sẽ tự chọn chủ đề phù hợp/)).toBeInTheDocument()
    expect(mockedSuggest).toHaveBeenCalledWith({ idea: '', gradeLevel: 'GRADE_1', subject: 'MATH' })
  })

  it('lỗi thì báo bằng câu rõ ràng và nút "Thử lại" gọi lại với cùng đầu vào', async () => {
    mockedSuggest.mockRejectedValueOnce(new Error('boom'))
    const user = userEvent.setup()
    renderPage()
    await pick(user)
    fireEvent.change(ideaBox(), { target: { value: IDEA } })
    attachLesson()
    await submitLesson(user)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Chưa lấy được đề xuất')
    expect(alert).toHaveTextContent('AI chưa đề xuất được lúc này')

    await user.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect((await screen.findAllByRole('radio')).length).toBeGreaterThanOrEqual(3)
    expect(mockedSuggest).toHaveBeenCalledTimes(2)
    expect(mockedSuggest.mock.calls[1][0]).toEqual(mockedSuggest.mock.calls[0][0])
  })

  it('AI không đề xuất được gì thì hiện trạng thái rỗng và hướng dẫn quay lại', async () => {
    mockedSuggest.mockResolvedValue([] as GameTypeSuggestion[])
    const user = userEvent.setup()
    renderPage()
    await pick(user)
    fireEvent.change(ideaBox(), { target: { value: IDEA } })
    attachLesson()
    await submitLesson(user)

    expect(await screen.findByText('Chưa có đề xuất cho ý tưởng này')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sửa mô tả' })).toBeEnabled()
  })

  it('chuyển sang bước đề xuất thì tiêu điểm vào tiêu đề của bước', async () => {
    const user = userEvent.setup()
    renderPage()

    await toSuggestions(user)

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'AI đề xuất kiểu chơi cho bài này' })).toHaveFocus(),
    )
  })
})


const CARD: GameUnderstanding = {
  learningGoal: 'Đếm số lượng con vật trong phạm vi 5',
  childAction: 'Đếm rồi chọn số đúng',
  content: ['3 con vịt', '5 con gà'],
  setting: 'Ao làng có vịt và gà',
  gameType: 'MATCHING',
  alternativeGameTypes: ['QUIZ', 'CUSTOM'],
  unsupported: [],
  assumptions: ['Phạm vi số trong 5'],
}

const understood = (patch: Partial<GameUnderstandingResponse> = {}): GameUnderstandingResponse => ({
  reply: 'Em hiểu bé sẽ đếm con vật rồi chọn số.',
  question: null,
  understanding: CARD,
  ready: true,
  ...patch,
})

const toChat = async (user: User, idea = IDEA) => {
  await pick(user, 'KINDERGARTEN', 'MATH')
  fireEvent.change(ideaBox(), { target: { value: idea } })
  await user.click(submit())
  await screen.findByRole('heading', { name: 'Trao đổi với trợ lý AI' })
}

describe('Tạo game mới: khung chat với trợ lý (POST /games/understand)', () => {
  beforeEach(() => {
    mockedUnderstand.mockReset()
    mockedUnderstand.mockResolvedValue(understood())
  })

  it('ý tưởng ghi lớp khác khối đang chọn thì cảnh báo, bấm đổi thì khối lớp đổi theo ý tưởng', async () => {
    const user = userEvent.setup()
    renderPage()

    await toChat(user, 'Đếm số trong phạm vi 20 cho học sinh lớp 1')

    const notice = screen.getByText(/Game sẽ được soạn cho/).closest('[role="status"]') as HTMLElement
    expect(notice).toHaveTextContent('Lớp 1')
    expect(notice).toHaveTextContent('Mầm non')
    await user.click(within(notice).getByRole('button', { name: 'Đổi sang Lớp 1' }))
    expect(screen.queryByText(/Game sẽ được soạn cho/)).not.toBeInTheDocument()
  })

  it('chưa chọn môn hoặc khối thì báo lỗi ở ô mô tả, không gọi trợ lý', async () => {
    const user = userEvent.setup()
    renderPage()
    fireEvent.change(ideaBox(), { target: { value: 'Một bài học bất kỳ nào đó' } })

    await user.click(submit())

    expect(ideaBox()).toHaveAccessibleDescription(/chọn môn học và khối lớp/)
    expect(mockedUnderstand).not.toHaveBeenCalled()
  })

  it('mô tả là tin nhắn đầu và tên bước xem lại giữ nguyên khi mở trợ lý', async () => {
    const user = userEvent.setup()
    renderPage()

    await toChat(user)

    expect(mockedUnderstand).toHaveBeenCalledWith(
      { subject: 'MATH', gradeLevel: 'KINDERGARTEN', messages: [{ role: 'TEACHER', text: IDEA }] },
      expect.anything(),
    )
    const log = screen.getByRole('log', { name: 'Cuộc trò chuyện với trợ lý AI' })
    const cardHeading = screen.getByRole('heading', { name: 'AI hiểu ý cô thế này' })
    expect(cardHeading.compareDocumentPosition(log) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(log).getByText(IDEA)).toBeInTheDocument()
    expect(await within(log).findByText('Em hiểu bé sẽ đếm con vật rồi chọn số.')).toBeInTheDocument()
    expect(screen.getByLabelText('Mục tiêu học')).toHaveValue(CARD.learningGoal)
    expect(screen.getByLabelText('Nội dung')).toHaveValue('3 con vịt\n5 con gà')
    expect(screen.getByText('Phạm vi số trong 5')).toBeInTheDocument()
    expect(btn(gameTypeLabel('MATCHING'))).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('figure', { name: `Ví dụ minh họa cách chơi: ${gameTypeLabel('MATCHING')}` })).toBeInTheDocument()
    expect(screen.getByText('Xem lại trước khi tạo').closest('li')).toHaveAttribute('aria-current', 'step')
  })

  it('câu hỏi lại có nút trả lời nhanh; bấm thì gửi lại đủ lịch sử (cô, trợ lý, cô) và thẻ hiện tại', async () => {
    mockedUnderstand.mockResolvedValueOnce(
      understood({ ready: false, reply: 'Em cần hỏi thêm.', question: { text: 'Bé đếm trong phạm vi mấy ạ?', quickReplies: ['Trong 5', 'Trong 10'] } }),
    )
    const user = userEvent.setup()
    renderPage()
    await toChat(user)

    await user.click(await screen.findByRole('button', { name: 'Trong 5' }))

    await waitFor(() => expect(mockedUnderstand).toHaveBeenCalledTimes(2))
    expect(mockedUnderstand.mock.calls[1][0]).toEqual({
      subject: 'MATH',
      gradeLevel: 'KINDERGARTEN',
      messages: [
        { role: 'TEACHER', text: IDEA },
        { role: 'ASSISTANT', text: 'Em cần hỏi thêm.\nBé đếm trong phạm vi mấy ạ?' },
        { role: 'TEACHER', text: 'Trong 5' },
      ],
      understanding: CARD,
    })
  })

  it('Mầm non xác nhận thẻ Tìm vật khác loại thì tạo game bằng hình', async () => {
    mockedUnderstand.mockResolvedValueOnce(understood({ understanding: { ...CARD, gameType: 'ODD_ONE_OUT' } }))
    const user = userEvent.setup()
    renderPage()
    await toChat(user)
    await user.click(await screen.findByRole('button', { name: 'Đúng rồi, tạo game' }))

    await waitFor(() => expect(buildGenerateRequest).toHaveBeenCalledWith(expect.objectContaining({ oddOneOutMode: 'IMAGE' }), 'idea', 'ODD_ONE_OUT'))
  })

  it('phần hệ thống chưa làm được hiện rõ kèm cách làm thay', async () => {
    mockedUnderstand.mockResolvedValueOnce(
      understood({ understanding: { ...CARD, unsupported: [{ need: 'Ghi âm giọng bé', fallback: 'Bé nghe rồi chọn tiếng đúng' }] } }),
    )
    const user = userEvent.setup()
    renderPage()
    await toChat(user)

    expect(await screen.findByText('Hệ thống chưa làm được, sẽ làm thay như sau:')).toBeInTheDocument()
    expect(screen.getByText('Ghi âm giọng bé')).toBeInTheDocument()
    expect(screen.getByText(/Bé nghe rồi chọn tiếng đúng/)).toBeInTheDocument()
  })

  it('cô sửa thẻ (mục tiêu, kiểu chơi) rồi nhắn tiếp: lần gửi sau mang theo bản đã sửa', async () => {
    const user = userEvent.setup()
    renderPage()
    await toChat(user)
    await screen.findByLabelText('Mục tiêu học')

    await user.clear(screen.getByLabelText('Mục tiêu học'))
    await user.type(screen.getByLabelText('Mục tiêu học'), 'Đếm trong phạm vi 10')
    await user.click(btn(gameTypeLabel('QUIZ')))
    await user.type(screen.getByLabelText('Nhắn cho trợ lý'), 'Thêm con mèo{Enter}')

    await waitFor(() => expect(mockedUnderstand).toHaveBeenCalledTimes(2))
    expect(mockedUnderstand.mock.calls[1][0].understanding).toEqual({
      ...CARD,
      learningGoal: 'Đếm trong phạm vi 10',
      gameType: 'QUIZ',
      alternativeGameTypes: ['MATCHING', 'CUSTOM'],
    })
  })

  it('trợ lý lỗi: báo lỗi, giữ tin của cô; "Thử lại" gửi lại đúng lịch sử đó', async () => {
    mockedUnderstand.mockReset()
    mockedUnderstand.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(understood())
    const user = userEvent.setup()
    renderPage()
    await toChat(user)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Trợ lý chưa trả lời được lúc này')
    expect(within(screen.getByRole('log')).getByText(IDEA)).toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Thử lại' }))

    await waitFor(() => expect(mockedUnderstand).toHaveBeenCalledTimes(2))
    expect(mockedUnderstand.mock.calls[1][0]).toEqual(mockedUnderstand.mock.calls[0][0])
    expect(await screen.findByLabelText('Mục tiêu học')).toHaveValue(CARD.learningGoal)
  })

  it.each(['Quay lại bước Mô tả bài học', 'Sửa mô tả'])('quay lại bằng %s vẫn giữ mô tả, môn và khối', async (action) => {
    const user = userEvent.setup()
    renderPage()
    await toChat(user)

    await user.click(btn(action))

    expect(ideaBox()).toHaveValue(IDEA)
    expect(btn('Mầm non')).toHaveAttribute('aria-pressed', 'true')
    expect(btn('Toán')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('Tạo game mới: khóa thẻ đúng lúc', () => {
  beforeEach(() => {
    mockedUnderstand.mockReset()
  })

  it('trợ lý còn câu hỏi thì chưa cho tạo game, có lời nhắc; trả lời xong thì mở khóa', async () => {
    mockedUnderstand
      .mockResolvedValueOnce(understood({ ready: false, question: { text: 'Phạm vi mấy ạ?', quickReplies: ['Trong 5'] } }))
      .mockResolvedValueOnce(understood())
    const user = userEvent.setup()
    renderPage()
    await toChat(user)

    const confirm = await screen.findByRole('button', { name: 'Đúng rồi, tạo game' })
    expect(confirm).toBeDisabled()
    expect(confirm).toHaveAccessibleDescription(/trả lời câu hỏi của trợ lý/)

    await user.click(btn('Trong 5'))

    await waitFor(() => expect(btn('Đúng rồi, tạo game')).toBeEnabled())
  })

  it('đang chờ trợ lý trả lời thì các ô của thẻ bị khóa (kết quả mới không ghi đè chỗ cô đang sửa)', async () => {
    let finish!: (value: GameUnderstandingResponse) => void
    mockedUnderstand.mockResolvedValueOnce(understood()).mockReturnValueOnce(
      new Promise((done) => {
        finish = done
      }),
    )
    const user = userEvent.setup()
    renderPage()
    await toChat(user)
    await screen.findByLabelText('Mục tiêu học')

    await user.type(screen.getByLabelText('Nhắn cho trợ lý'), 'Thêm con mèo{Enter}')

    expect(screen.getByLabelText('Mục tiêu học')).toBeDisabled()
    expect(btn(gameTypeLabel('QUIZ'))).toBeDisabled()
    expect(btn('Đúng rồi, tạo game')).toBeDisabled()
    expect(screen.getByLabelText('Nhắn cho trợ lý')).toHaveFocus()
    finish(understood())
    await waitFor(() => expect(screen.getByLabelText('Mục tiêu học')).toBeEnabled())
  })
})
