// Nguồn âm thanh/nhạc có sẵn của hệ thống (/assets/..., /sounds/...) nằm trong kho Supabase Storage của từng môi trường, dưới tiền tố
// audio/ (scripts/assets/upload-audio.mjs). Biến build VITE_ASSET_STORAGE_PUBLIC_URL (đúng giá trị ASSET_STORAGE_PUBLIC_URL của backend)
// chọn kho; để trống thì giữ đường dẫn cũ, phát từ file đi kèm frontend (dev, test).

/** Chỉ nhận https; bỏ "/" cuối. Giá trị khác (rỗng, http, rác) coi như chưa cấu hình. */
export function normalizeStoreBase(raw: unknown): string {
  const base = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : ''
  return /^https:\/\/[^\s/@?#]+(\/[^\s?#]*)?$/.test(base) ? base : ''
}

const STORE_BASE = normalizeStoreBase(import.meta.env.VITE_ASSET_STORAGE_PUBLIC_URL)

const SYSTEM_AUDIO_PREFIXES = ['/assets/', '/sounds/']

/**
 * Địa chỉ phát của một âm thanh. Chỉ đổi đường dẫn âm thanh có sẵn của hệ thống; file tải lên (/media/...), giọng đọc và mọi URL
 * tuyệt đối giữ nguyên.
 */
export function audioSource(path: string, base: string = STORE_BASE): string {
  if (!base || path.includes('..') || !SYSTEM_AUDIO_PREFIXES.some((prefix) => path.startsWith(prefix))) return path
  return `${base}/audio${path}`
}
