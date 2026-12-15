import type { ReactNode } from 'react'
import type { ResolvedPresentation } from '../../utils/presentation'
import { PresentationContextObject } from './usePresentation'

export function PresentationProvider({ presentation, children }: { presentation: ResolvedPresentation; children: ReactNode }) {
  return <PresentationContextObject.Provider value={presentation}>{children}</PresentationContextObject.Provider>
}
