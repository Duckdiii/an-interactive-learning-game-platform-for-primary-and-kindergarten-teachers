import { createContext, useContext } from 'react'
import type { ResolvedPresentation } from '../../utils/presentation'

// Vật mang đáp án và bố cục của game đang chơi; null khi chưa có nơi nào cung cấp (renderer tự dùng mặc định theo thế giới).
export const PresentationContextObject = createContext<ResolvedPresentation | null>(null)

export const usePresentation = () => useContext(PresentationContextObject)
