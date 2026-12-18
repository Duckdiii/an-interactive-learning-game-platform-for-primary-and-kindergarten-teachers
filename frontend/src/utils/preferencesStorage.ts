export type FontSizeScale = 'sm' | 'md' | 'lg' | 'xl'
export type SurfaceTone = 'cream' | 'bright' | 'dusk'

export interface DisplayPreferences {
  fontSize: FontSizeScale
  surfaceTone: SurfaceTone
  highContrast: boolean
  ambientPaused: boolean
  pointerStickEnabled: boolean
  mutePreviewAudio: boolean
}

export const DEFAULT_DISPLAY_PREFERENCES: DisplayPreferences = {
  fontSize: 'md',
  surfaceTone: 'cream',
  highContrast: false,
  ambientPaused: false,
  pointerStickEnabled: true,
  mutePreviewAudio: false,
}

const STORAGE_KEY = 'aigame_display_preferences_v1'
const FONT_SIZES = new Set<FontSizeScale>(['sm', 'md', 'lg', 'xl'])
const SURFACE_TONES = new Set<SurfaceTone>(['cream', 'bright', 'dusk'])

// Trạng thái tắt tiếng xem trước trong bộ nhớ (để audio/speech đọc tức thì mà không cần đụng localStorage mỗi lần phát).
let previewAudioMuted = false

export function setPreviewAudioMutedState(muted: boolean): void {
  previewAudioMuted = muted
}

export function isPreviewAudioMuted(): boolean {
  return previewAudioMuted
}

function sanitize(raw: unknown): DisplayPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DISPLAY_PREFERENCES }
  const obj = raw as Record<string, unknown>
  return {
    fontSize: typeof obj.fontSize === 'string' && FONT_SIZES.has(obj.fontSize as FontSizeScale)
      ? (obj.fontSize as FontSizeScale)
      : DEFAULT_DISPLAY_PREFERENCES.fontSize,
    surfaceTone: typeof obj.surfaceTone === 'string' && SURFACE_TONES.has(obj.surfaceTone as SurfaceTone)
      ? (obj.surfaceTone as SurfaceTone)
      : DEFAULT_DISPLAY_PREFERENCES.surfaceTone,
    highContrast: typeof obj.highContrast === 'boolean' ? obj.highContrast : DEFAULT_DISPLAY_PREFERENCES.highContrast,
    ambientPaused: typeof obj.ambientPaused === 'boolean' ? obj.ambientPaused : DEFAULT_DISPLAY_PREFERENCES.ambientPaused,
    pointerStickEnabled: typeof obj.pointerStickEnabled === 'boolean'
      ? obj.pointerStickEnabled
      : DEFAULT_DISPLAY_PREFERENCES.pointerStickEnabled,
    mutePreviewAudio: typeof obj.mutePreviewAudio === 'boolean'
      ? obj.mutePreviewAudio
      : DEFAULT_DISPLAY_PREFERENCES.mutePreviewAudio,
  }
}

/** Chỉ lưu cờ hiển thị UI (không chứa nội dung bài học, prompt hay thông tin cá nhân). */
export function loadDisplayPreferences(): DisplayPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_DISPLAY_PREFERENCES }
    return sanitize(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_DISPLAY_PREFERENCES }
  }
}

export function saveDisplayPreferences(preferences: DisplayPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    // Trình duyệt chặn bộ nhớ hoặc đầy: giữ trạng thái trong phiên hiện tại.
  }
}
