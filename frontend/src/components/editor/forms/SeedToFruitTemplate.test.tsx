import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { uploadSeedClozeMedia } from '../../../services/seedToFruitMedia'
import SeedToFruitTemplate from './SeedToFruitTemplate'

vi.mock('../../../services/seedToFruitMedia', () => ({ uploadSeedClozeMedia: vi.fn() }))

describe('SeedToFruitTemplate', () => {
  it('chỉ thay câu sau khi giáo viên xác nhận', async () => {
    const user = userEvent.setup()
    const onApply = vi.fn()
    render(<SeedToFruitTemplate onApply={onApply} />)
    const button = screen.getByRole('button', { name: 'Dùng mẫu Từ hạt đến quả' })
    await user.click(button)
    await user.click(screen.getByRole('button', { name: 'Hủy' }))
    expect(onApply).not.toHaveBeenCalled()
    await user.click(button)
    await user.click(screen.getByRole('button', { name: 'Thay bằng câu mẫu' }))
    expect(onApply).toHaveBeenCalledOnce()
  })

  it('giữ nội dung Điền hình khi tải lỗi, chỉ áp bộ ảnh sau khi tải đủ', async () => {
    const user = userEvent.setup()
    const onImages = vi.fn()
    const uploaded = { sceneImageUrl: 'https://example.test/scene.png', optionImages: [] }
    vi.mocked(uploadSeedClozeMedia).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(uploaded)
    render(<SeedToFruitTemplate onImages={onImages} />)
    await user.click(screen.getByRole('button', { name: 'Dùng mẫu Từ hạt đến quả' }))
    await user.click(screen.getByRole('button', { name: 'Thay bằng câu mẫu' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được bộ tranh')
    expect(onImages).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Thay bằng câu mẫu' }))
    expect(onImages).toHaveBeenCalledWith(uploaded)
  })
})
