import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { clearStoredSession } from './utils/authStorage'

// Bảo đảm unmount React trước khi xóa phiên trong RAM để không phát cảnh báo act(...) và tránh rò rỉ giữa các test.
afterEach(() => {
  cleanup()
  clearStoredSession()
})

// findBy*/waitFor mặc định chỉ chờ 1 giây: khi chạy cả bộ, máy bận làm vài test chập chờn. Chờ lâu hơn không làm chậm test đạt (trả về ngay khi thấy).
configure({ asyncUtilTimeout: 5_000 })

// Test không chờ độ trễ giả lập của bộ dữ liệu mẫu trong src/test/mock (test cần độ trễ thì tự đặt lại bằng vi.stubEnv).
vi.stubEnv('VITE_MOCK_LATENCY_MS', '0')

// jsdom không cài sẵn ResizeObserver — cần polyfill tối thiểu cho các component tự co giãn
// theo khung chứa (ví dụ games/common/ResponsiveStage.tsx).
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver

// Nhạc nền mặc định bật nên mọi màn chơi dựng Howl thật; các test không bàn về nhạc dùng bản im lặng này
// (backgroundMusic.test.ts gọi vi.unmock để kiểm bản thật).
vi.mock('./player/audio/backgroundMusic', () => ({
  createBackgroundMusic: () => ({ start: vi.fn(), stop: vi.fn() }),
  musicUrlForTheme: () => '/assets/music/music-happy.mp3',
}))
