import { useContext } from 'react'
import { SceneContext } from './sceneContext'
import { useCompactLandscape } from './useCompactLandscape'

/** Dùng bản bố cục DOM (thay khung vẽ) khi màn thấp xoay ngang hoặc khi màn chơi có lớp da chủ đề. */
export function useDomLayout() {
  const compact = useCompactLandscape()
  const scene = useContext(SceneContext)
  return compact || scene !== undefined
}
