import { useEffect, useRef } from 'react'
import { viText } from '../../../constants/viText'
import { PREVIEW_FRAME_PATH } from './previewModel'
import type { PreviewSceneProps } from './PreviewScene'

// Bố cục điện thoại dựa trên kích thước CỬA SỔ (@media, matchMedia) nên phải chạy trong cửa sổ con đúng cỡ máy.
export default function PhoneFrame({ scene }: { scene: PreviewSceneProps }) {
  const ref = useRef<HTMLIFrameElement>(null)

  // Gửi lại theo nội dung: object mới mỗi lần trang soạn vẽ lại sẽ làm cửa sổ con quên trạng thái chấm.
  const payload = JSON.stringify(scene)

  useEffect(() => {
    const send = () => ref.current?.contentWindow?.postMessage({ type: 'preview-scene', scene: JSON.parse(payload) }, window.location.origin)
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== ref.current?.contentWindow) return
      if (event.data?.type === 'preview-ready') send()
      // Phím Esc bấm trong cửa sổ con không tới hộp thoại, nên phát lại ở trang cha.
      if (event.data?.type === 'preview-escape') ref.current?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    }

    window.addEventListener('message', receive)
    send()

    return () => window.removeEventListener('message', receive)
  }, [payload])

  return (
    <>
      <iframe ref={ref} src={PREVIEW_FRAME_PATH} title={viText.editor.preview.frameLabel} className="size-full border-0" />
      {/* Điểm dừng sau cửa sổ con: Tab đi hết game vẫn còn trong hộp thoại, bẫy Tab của hộp đưa về đầu. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <span tabIndex={0} className="sr-only" />
    </>
  )
}
