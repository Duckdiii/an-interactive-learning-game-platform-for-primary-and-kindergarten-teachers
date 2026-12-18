import { useEffect, useState } from 'react'
import { resolveUiProfile } from '../../../player/profile/resolveUiProfile'
import { playerRootVars } from '../../../player/theme/playerRootVars'
import PreviewScene from './PreviewScene'
import type { PreviewSceneProps } from './PreviewScene'

// Trang trong cửa sổ con của khung Điện thoại: không nạp App/đăng nhập, chỉ vẽ cảnh do trang soạn gửi sang.
export default function PreviewFrameRoot() {
  const [scene, setScene] = useState<PreviewSceneProps | null>(null)

  useEffect(() => {
    const origin = window.location.origin
    const receive = (event: MessageEvent) => {
      if (event.origin === origin && event.source === window.parent && event.data?.type === 'preview-scene') setScene(event.data.scene)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing && !event.repeat) window.parent.postMessage({ type: 'preview-escape' }, origin)
    }

    window.addEventListener('message', receive)
    window.addEventListener('keydown', escape)
    window.parent.postMessage({ type: 'preview-ready' }, origin)

    return () => {
      window.removeEventListener('message', receive)
      window.removeEventListener('keydown', escape)
    }
  }, [])

  if (!scene) return null

  return (
    <div className="h-dvh" style={playerRootVars(resolveUiProfile({ gradeLevel: scene.gradeLevel })).vars}>
      <PreviewScene {...scene} embedded={false} />
    </div>
  )
}
