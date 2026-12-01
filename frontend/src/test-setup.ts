import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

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
