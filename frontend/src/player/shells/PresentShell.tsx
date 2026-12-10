import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { viText } from '../../constants/viText'
import { PRESENT_HEIGHT, PRESENT_WIDTH, fitScale } from '../present/presentLayout'
import { quietButton } from '../present/presentStyles'
import { useAutoHide } from '../present/useAutoHide'
import type { PresentFullscreen } from '../present/useFullscreen'

function useViewportScale() {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(() => fitScale(window.innerWidth, window.innerHeight))

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const update = () => {
      if (!viewport.clientWidth || !viewport.clientHeight) return
      setScale(fitScale(viewport.clientWidth, viewport.clientHeight))
    }
    const observer = new ResizeObserver(update)
    observer.observe(viewport)
    update()

    return () => observer.disconnect()
  }, [])

  return { viewportRef, scale }
}

interface PresentShellProps {
  /** Nút của giáo viên ở thanh dưới màn hình. */
  controls: ReactNode
  /** Dòng nhắc phím tắt ở cuối thanh. */
  hint?: string
  keepControlsVisible?: boolean
  controlsDisabled?: boolean
  /** Phòng thi đấu vẫn dùng bố cục phủ thanh lên khung chiếu. */
  overlayControls?: boolean
  fullscreen?: PresentFullscreen
  fullscreenActions?: ReactNode
  fullscreenGame?: boolean
  children: ReactNode
}

/**
 * Khung 1280×720 co theo vùng chiếu. Thanh độc lập giữ chỗ cả khi ẩn để vị trí đáp án không thay đổi giữa hai lần chạm.
 */
export default function PresentShell({ controls, hint, children, keepControlsVisible = false, controlsDisabled = false, overlayControls = false, fullscreen, fullscreenActions, fullscreenGame = false }: PresentShellProps) {
  const { viewportRef, scale } = useViewportScale()
  const { visible, show, barRef, barProps } = useAutoHide()
  const toolbarId = useId()
  const shown = keepControlsVisible || visible
  const fullscreenActive = fullscreen?.active === true
  const focusToolbar = useRef(false)

  useLayoutEffect(() => {
    if (!shown || !focusToolbar.current) return
    focusToolbar.current = false
    barRef.current?.querySelector<HTMLElement>('button:not(:disabled):not([aria-disabled="true"]), a[href]')?.focus()
  }, [shown, barRef])

  const toolbar = (
    <div
      id={toolbarId}
      ref={barRef}
      role="group"
      aria-label={viText.present.toolbarLabel}
      inert={controlsDisabled || (!overlayControls && !shown)}
      {...barProps}
      // Sau một cú bấm chuột, Space/Enter vẫn là phím tắt của màn chiếu.
      onClick={(event) => {
        if (event.detail > 0 && event.target instanceof HTMLElement) event.target.closest('button')?.blur()
      }}
      className={[
        'flex items-center bg-play-ink/90 text-white',
        overlayControls
          ? 'absolute inset-x-0 bottom-0 gap-3 px-6 py-4 transition-[transform,opacity]'
          : 'max-h-[42dvh] flex-wrap justify-center gap-2 overflow-y-auto px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-opacity sm:px-4',
        'duration-300 motion-reduce:transition-none',
        shown ? 'opacity-100' : 'pointer-events-none opacity-0',
        overlayControls ? (shown ? 'translate-y-0' : 'translate-y-full') : '',
      ].join(' ')}
    >
      <span className={`text-sm font-bold uppercase tracking-wide opacity-80 ${overlayControls ? 'mr-2' : 'mr-2 hidden lg:inline'}`}>{viText.present.teacher}</span>
      {controls}
      {hint ? <span className={`text-sm font-semibold opacity-80 ${overlayControls ? 'ml-auto' : 'ml-2 hidden lg:inline'}`}>{hint}</span> : null}
    </div>
  )

  return (
    <div className={`fixed inset-0 flex flex-col overflow-hidden bg-play-ink ${overlayControls || fullscreenActive ? '' : 'max-sm:portrait:justify-center'}`}>
      <div ref={viewportRef} className={[
        'relative min-h-0 flex-1 overflow-hidden',
        overlayControls || fullscreenActive ? '' : 'max-sm:portrait:max-h-[56dvh] max-sm:portrait:flex-none max-sm:portrait:aspect-video',
        shown || fullscreenActive ? '' : 'cursor-none',
      ].join(' ')}>
        <div
          data-testid="present-stage"
          data-game-stage={fullscreenGame ? 'true' : undefined}
          className={`absolute left-1/2 top-1/2 flex flex-col overflow-hidden bg-play-page text-play-ink ${fullscreenGame ? 'max-sm:portrait:inset-0 max-sm:portrait:w-full! max-sm:portrait:h-full! max-sm:portrait:transform-none! max-sm:portrait:[--present-scale:1]!' : ''}`}
          style={{ width: PRESENT_WIDTH, height: PRESENT_HEIGHT, transform: `translate(-50%, -50%) scale(${scale})`, transformOrigin: 'center', '--present-scale': scale } as CSSProperties}
        >
          <main className="flex min-h-0 flex-1 flex-col">{children}</main>
          {overlayControls ? toolbar : null}
        </div>
      </div>
      {fullscreenActive ? (
        <>
          {!controlsDisabled ? (
            <button
              type="button"
              aria-label={viText.present.exitFullscreen}
              title={viText.present.exitFullscreen}
              className="absolute right-2 top-2 z-10 grid size-11 place-items-center rounded-lg bg-play-ink/90 text-xl text-white sm:[@media(pointer:fine)]:opacity-0 sm:[@media(pointer:fine)]:hover:opacity-100 sm:[@media(pointer:fine)]:focus-visible:opacity-100"
              onClick={fullscreen.toggle}
            >
              <span aria-hidden="true">×</span>
            </button>
          ) : null}
          {fullscreenActions}
        </>
      ) : !overlayControls ? (
        <div className="relative shrink-0">
          {!shown && !controlsDisabled ? (
            <button
              type="button"
              aria-controls={toolbarId}
              aria-expanded={false}
              onPointerDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === ' ' || event.key === 'Enter') event.stopPropagation()
              }}
              onClick={(event) => {
                focusToolbar.current = event.detail === 0
                show()
              }}
              className={`${quietButton} absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 sm:[@media(pointer:fine)]:opacity-0 sm:[@media(pointer:fine)]:focus-visible:opacity-100`}
            >
              {viText.present.showControls}
            </button>
          ) : null}
          {toolbar}
        </div>
      ) : null}
    </div>
  )
}
