import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { stopSpeech } from '../player/audio/optionSpeech'
import { audioService } from '../services/pipeline/audioService'
import {
  DEFAULT_DISPLAY_PREFERENCES,
  loadDisplayPreferences,
  saveDisplayPreferences,
  setPreviewAudioMutedState,
} from '../utils/preferencesStorage'
import type { DisplayPreferences } from '../utils/preferencesStorage'
import { DisplayPreferencesContext } from './displayPreferencesObject'

function isCustomized(prefs: DisplayPreferences): boolean {
  return (
    prefs.fontSize !== DEFAULT_DISPLAY_PREFERENCES.fontSize
    || prefs.surfaceTone !== DEFAULT_DISPLAY_PREFERENCES.surfaceTone
    || prefs.highContrast !== DEFAULT_DISPLAY_PREFERENCES.highContrast
    || prefs.ambientPaused !== DEFAULT_DISPLAY_PREFERENCES.ambientPaused
    || prefs.pointerStickEnabled !== DEFAULT_DISPLAY_PREFERENCES.pointerStickEnabled
    || prefs.mutePreviewAudio !== DEFAULT_DISPLAY_PREFERENCES.mutePreviewAudio
  )
}

export default function DisplayPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<DisplayPreferences>(() => loadDisplayPreferences())

  const updatePreference = useCallback(
    <K extends keyof DisplayPreferences>(key: K, value: DisplayPreferences[K]) => {
      setPreferences((current) => {
        if (current[key] === value) return current
        const next = { ...current, [key]: value }
        saveDisplayPreferences(next)
        return next
      })
    },
    [],
  )

  const resetPreferences = useCallback(() => {
    const next = { ...DEFAULT_DISPLAY_PREFERENCES }
    saveDisplayPreferences(next)
    setPreferences(next)
  }, [])

  // Áp dụng thuộc tính hiển thị lên <html> trong phạm vi không gian làm việc của giáo viên;
  // gỡ sạch khi rời khỏi AppLayout (ví dụ khi sang màn hình chơi/trình chiếu của học sinh).
  useEffect(() => {
    const root = document.documentElement
    root.dataset.fontScale = preferences.fontSize
    root.dataset.surfaceTone = preferences.surfaceTone
    if (preferences.highContrast) root.dataset.highContrast = 'true'
    else delete root.dataset.highContrast
    if (preferences.ambientPaused) root.dataset.ambientPaused = 'true'
    else delete root.dataset.ambientPaused

    setPreviewAudioMutedState(preferences.mutePreviewAudio)
    audioService.setMuted(preferences.mutePreviewAudio)
    if (preferences.mutePreviewAudio) stopSpeech()

    return () => {
      delete root.dataset.fontScale
      delete root.dataset.surfaceTone
      delete root.dataset.highContrast
      delete root.dataset.ambientPaused
      setPreviewAudioMutedState(false)
      audioService.setMuted(false)
    }
  }, [preferences])

  const value = useMemo(
    () => ({
      preferences,
      hasCustomPreferences: isCustomized(preferences),
      updatePreference,
      resetPreferences,
    }),
    [preferences, updatePreference, resetPreferences],
  )

  return (
    <DisplayPreferencesContext.Provider value={value}>
      {children}
    </DisplayPreferencesContext.Provider>
  )
}
