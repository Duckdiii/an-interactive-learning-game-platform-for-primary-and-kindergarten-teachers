import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Node as KonvaNode } from 'konva/lib/Node'
import type { Stage as KonvaStage } from 'konva/lib/Stage'
import { Stage } from 'react-konva'

interface ResponsiveStageProps {
  /** Kích thước "thiết kế" — toạ độ của mọi phần tử con bên trong tính theo hệ này, không đổi. */
  width: number
  height: number
  children: ReactNode
  /** Giới hạn sân theo cả chiều rộng và chiều cao của vùng chứa có kích thước cố định. */
  fitHeight?: boolean
  /** Phần đầu của hệ tọa độ nằm ngoài khung hiển thị (ví dụ HUD đã đưa ra thành nút HTML). */
  topInset?: number
  /** Báo hệ số co hiện tại (để renderer đổi bố cục theo vùng chạm thật, ví dụ Matching). Không bắt buộc. */
  onScaleChange?: (scale: number) => void
}

/**
 * Bọc `Stage` của Konva, tự co giãn theo chiều rộng khung chứa thật (dùng ResizeObserver) để không
 * tràn ngang trên màn hình nhỏ hơn kích thước thiết kế (mobile/tablet). Vùng chạm co giãn tỉ lệ
 * theo màn hình thật nên vẫn giữ đúng tỉ lệ 340x200 đã thiết kế, không co nhỏ hơn mức cần thiết.
 * Không phóng to vượt kích thước thiết kế trên màn hình lớn hơn (scale tối đa 1).
 * Dùng chung cho mọi renderer, không chỉ riêng Quiz.
 */
export default function ResponsiveStage({ width, height, children, fitHeight, topInset = 0, onScaleChange }: ResponsiveStageProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<KonvaStage>(null)
  const [scale, setScale] = useState(1)
  const visibleHeight = height - topInset

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const cancelDrag = () => {
      stageRef.current?.find((node: KonvaNode) => node.isDragging()).forEach((node) => node.stopDrag())
    }
    let previousWidth = container.clientWidth
    let previousHeight = container.clientHeight
    const updateScale = () => {
      const availableWidth = container.clientWidth
      const availableHeight = container.clientHeight
      if (availableWidth > 0 && (!fitHeight || availableHeight > 0)) {
        // Con trỏ còn giữ toạ độ cũ. Kết thúc thao tác trước khi đổi hệ số co.
        if (availableWidth !== previousWidth || (fitHeight && availableHeight !== previousHeight)) cancelDrag()
        previousWidth = availableWidth
        previousHeight = availableHeight
        const next = Math.min(1, availableWidth / width, fitHeight ? availableHeight / visibleHeight : 1)
        setScale(next)
        onScaleChange?.(next)
      }
    }

    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(container)
    const orientation = window.matchMedia?.('(orientation: portrait)')
    orientation?.addEventListener?.('change', cancelDrag)
    return () => {
      orientation?.removeEventListener?.('change', cancelDrag)
      observer.disconnect()
    }
  }, [fitHeight, onScaleChange, visibleHeight, width])

  return (
    <div ref={containerRef} style={{ width: '100%', height: fitHeight ? '100%' : undefined, display: 'flex', justifyContent: 'center', alignItems: fitHeight ? 'center' : undefined }}>
      <Stage ref={stageRef} width={width * scale} height={visibleHeight * scale} y={-topInset * scale} scaleX={scale} scaleY={scale}>
        {children}
      </Stage>
    </div>
  )
}
