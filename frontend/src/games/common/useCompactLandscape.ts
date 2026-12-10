import { useSyncExternalStore } from 'react'

export const COMPACT_LANDSCAPE_QUERY = '(orientation: landscape) and (max-width: 1100px) and (max-height: 520px)'

const getQuery = () => typeof window === 'undefined' ? undefined : window.matchMedia?.(COMPACT_LANDSCAPE_QUERY)
const getSnapshot = () => getQuery()?.matches === true

function subscribe(notify: () => void) {
  const query = getQuery()
  query?.addEventListener?.('change', notify)
  return () => query?.removeEventListener?.('change', notify)
}

export function useCompactLandscape() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
