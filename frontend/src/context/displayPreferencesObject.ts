import { createContext, useContext } from 'react'
import { DEFAULT_DISPLAY_PREFERENCES } from '../utils/preferencesStorage'
import type { DisplayPreferences } from '../utils/preferencesStorage'

export interface DisplayPreferencesContextValue {
  preferences: DisplayPreferences
  hasCustomPreferences: boolean
  updatePreference: <K extends keyof DisplayPreferences>(key: K, value: DisplayPreferences[K]) => void
  resetPreferences: () => void
}

const FALLBACK_VALUE: DisplayPreferencesContextValue = {
  preferences: DEFAULT_DISPLAY_PREFERENCES,
  hasCustomPreferences: false,
  updatePreference: () => {},
  resetPreferences: () => {},
}

export const DisplayPreferencesContext = createContext<DisplayPreferencesContextValue>(FALLBACK_VALUE)

export function useDisplayPreferences(): DisplayPreferencesContextValue {
  return useContext(DisplayPreferencesContext)
}
