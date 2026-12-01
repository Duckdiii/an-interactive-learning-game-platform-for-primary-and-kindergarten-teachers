import { AxiosError, CanceledError } from 'axios'

// Môi trường chạy chung của mọi service mô phỏng: độ trễ giả lập và kịch bản (bình thường, trống, lỗi, chậm) để kiểm các
// trạng thái giao diện mà không cần backend (normal, empty, error, timeout, slow). Đổi kịch bản bằng setMockScenario (chỉ dùng trong test).

export type MockScenario = 'normal' | 'empty' | 'error' | 'timeout' | 'slow'

const SLOW_MS = 3000
const DEFAULT_LATENCY_MS = 400

let scenario: MockScenario = 'normal'

export const getMockScenario = () => scenario

export function setMockScenario(next: MockScenario) {
  scenario = next
}

// Để trống hoặc giá trị không hợp lệ (chữ, số âm) thì dùng độ trễ mặc định, không coi chuỗi rỗng là 0.
function latencyMs() {
  const raw = String(import.meta.env.VITE_MOCK_LATENCY_MS ?? '').trim()
  const configured = raw === '' ? Number.NaN : Number(raw)

  return Number.isFinite(configured) && configured >= 0 ? configured : DEFAULT_LATENCY_MS
}

/** Độ trễ của MỘT lời gọi theo kịch bản hiện tại (kịch bản `slow` kéo dài tối thiểu 3 giây). */
export function mockTotalDelayMs(ms: number = latencyMs()) {
  return scenario === 'slow' ? Math.max(ms, SLOW_MS) : ms
}

export function mockDelay(ms: number = latencyMs()) {
  const wait = mockTotalDelayMs(ms)

  return new Promise<void>((resolve) => setTimeout(resolve, wait))
}

/** Chờ `ms` mili giây nhưng dừng ngay (ném lỗi hủy giống axios) khi `signal` bị hủy: để thử nút "Hủy" của các thao tác chạy lâu. */
export function mockWait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new CanceledError('canceled'))

      return
    }

    const onAbort = () => {
      clearTimeout(timer)
      reject(new CanceledError('canceled'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** Lỗi mất kết nối giống lỗi thật của axios, để `parseApiError` ra đúng câu "kiểm tra mạng". */
export const mockNetworkError = () => new AxiosError('Network Error', 'ERR_NETWORK')

/** Lỗi quá thời gian chờ giống axios (mã ECONNABORTED), để giao diện hiện câu "phản hồi quá chậm". */
export const mockTimeoutError = () => new AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED')

/**
 * Chạy một lời gọi mô phỏng: chờ độ trễ giả lập, ném lỗi mạng nếu kịch bản là `error`, ngược lại gọi `produce` với kịch
 * bản hiện tại (để service tự trả dữ liệu trống khi `empty`).
 */
export async function runMock<T>(produce: (current: MockScenario) => T | Promise<T>): Promise<T> {
  await mockDelay()

  // `navigator.onLine === false` (chế độ Offline của DevTools) cũng như mất mạng thật: thử mất mạng giữa chừng mà không cần đổi kịch bản.
  if (scenario === 'error' || !navigator.onLine) throw mockNetworkError()
  if (scenario === 'timeout') throw mockTimeoutError()

  return produce(scenario)
}
