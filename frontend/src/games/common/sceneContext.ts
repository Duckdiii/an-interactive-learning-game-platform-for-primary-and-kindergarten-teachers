import { createContext } from 'react'

const SCENE_THEMES = ['farm', 'ocean', 'space', 'jungle', 'bee', 'rabbit', 'owl', 'school', 'traffic', 'market'] as const

// Lớp da của màn chơi do khung chơi quyết định; không có Provider (xem trước, trình chiếu) thì renderer vẽ như cũ.
export type Scene = `kenney-${(typeof SCENE_THEMES)[number]}`

/** Mọi game trừ CPF (CUSTOM, làm sau); chủ đề mặc định giữ giao diện cũ. */
export const sceneFor = (gameType: string | undefined, themeId: string): Scene | undefined => {
  const theme = SCENE_THEMES.find((id) => id === themeId)
  return gameType !== 'CUSTOM' && theme ? `kenney-${theme}` : undefined
}

export const SceneContext = createContext<Scene | undefined>(undefined)
