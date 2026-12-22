import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import DeviceFrame from './DeviceFrame'

afterEach(() => vi.restoreAllMocks())

it('thu nhỏ sân chơi theo chiều cao khung, không phóng to', () => {
  const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(560)
  const { unmount } = render(<DeviceFrame><p>sân</p></DeviceFrame>)
  expect(screen.getByText('sân').parentElement!.style.transform).toBe('scale(0.7)')
  unmount()
  height.mockReturnValue(256)
  const low = render(<DeviceFrame><p>sân</p></DeviceFrame>)
  expect(screen.getByText('sân').parentElement!.style.transform).toBe('scale(1)')
  low.unmount()
  height.mockReturnValue(1200)
  render(<DeviceFrame><p>sân</p></DeviceFrame>)
  expect(screen.getByText('sân').parentElement!.style.transform).toBe('scale(1)')
})
