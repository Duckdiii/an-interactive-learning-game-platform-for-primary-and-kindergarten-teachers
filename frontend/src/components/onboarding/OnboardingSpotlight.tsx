import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Button from '../Button'

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]'
const PADDING = 6

interface SpotlightProps {
  targetId: string
  title: string
  description: string
  onLeave: () => void
  retry?: () => void
}

interface Placement {
  top: number
  right: number
  bottom: number
  left: number
  panelTop: number
  panelLeft: number
  panelWidth: number
  maxPanelHeight: number
  compact: boolean
}

export default function OnboardingSpotlight({ targetId, title, description, onLeave, retry }: SpotlightProps) {
  const panel = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const leaveRef = useRef(onLeave)
  const [placement, setPlacement] = useState<Placement>()

  useLayoutEffect(() => {
    leaveRef.current = onLeave
  }, [onLeave])

  useLayoutEffect(() => {
    const target = document.getElementById(targetId)
    const card = panel.current
    if (!target || !card) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const place = () => {
      const rect = target.getBoundingClientRect()
      const width = document.documentElement.clientWidth
      const visibleTop = window.visualViewport?.offsetTop ?? 0
      const visibleHeight = window.visualViewport?.height ?? window.innerHeight
      const visibleBottom = visibleTop + visibleHeight
      const height = window.innerHeight
      const left = Math.max(0, rect.left - PADDING)
      const right = Math.min(width, rect.right + PADDING)
      const header = document.querySelector('[data-onboarding-header]')?.getBoundingClientRect()
      const headerBottom = header?.height ? header.bottom : 0
      const top = Math.min(height, Math.max(headerBottom, rect.top - PADDING))
      const bottom = Math.max(top, Math.min(height, rect.bottom + PADDING))
      const panelWidth = Math.min(width - 24, 340)
      const side = width - right >= panelWidth + 24 ? 'right' : left >= panelWidth + 24 ? 'left' : null
      const panelLeft = side === 'right' ? right + 12 : side === 'left' ? left - panelWidth - 12
        : Math.min(Math.max(left, 12), width - panelWidth - 12)
      const above = Math.max(0, top - visibleTop - 24)
      const below = Math.max(0, visibleBottom - bottom - 24)
      const showBelow = below >= card.scrollHeight || below >= above
      const maxPanelHeight = Math.max(44, Math.min(visibleHeight * 0.45, side ? visibleHeight - 24 : showBelow ? below : above))
      const panelHeight = Math.min(card.scrollHeight, maxPanelHeight)
      const anchor = side ? top : showBelow ? bottom + 12 : top - panelHeight - 12
      const panelTop = Math.max(visibleTop + 12, Math.min(anchor, visibleBottom - panelHeight - 12))
      setPlacement({ top, right, bottom, left, panelTop, panelLeft, panelWidth, maxPanelHeight, compact: visibleHeight < 500 })
    }

    const handleKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        leaveRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const controls = [target, ...target.querySelectorAll<HTMLElement>(FOCUSABLE), ...card.querySelectorAll<HTMLElement>(FOCUSABLE)]
        .filter((node) => node.matches(FOCUSABLE) && node.getClientRects().length > 0)
      if (!controls.length) return
      const index = controls.indexOf(document.activeElement as HTMLElement)
      const next = index < 0 ? (event.shiftKey ? controls.length - 1 : 0)
        : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length
      event.preventDefault()
      controls[next].focus()
    }

    target.scrollIntoView?.({ block: 'center', inline: 'nearest' })
    const frame = window.requestAnimationFrame(() => {
      place()
      titleRef.current?.focus({ preventScroll: true })
    })
    const resize = new ResizeObserver(place)
    resize.observe(target)
    resize.observe(card)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    document.addEventListener('keydown', handleKeys, true)
    return () => {
      const current = document.activeElement
      if (current && card.contains(current) && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', handleKeys, true)
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      resize.disconnect()
    }
  }, [targetId])

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[100]" data-testid="onboarding-spotlight">
      {placement ? (
        <div aria-hidden="true" data-testid="onboarding-shade">
          <div className="pointer-events-auto absolute inset-x-0 top-0 bg-slate-950/75" style={{ height: placement.top }} />
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 bg-slate-950/75" style={{ top: placement.bottom }} />
          <div className="pointer-events-auto absolute left-0 bg-slate-950/75" style={{ width: placement.left, top: placement.top, height: placement.bottom - placement.top }} />
          <div className="pointer-events-auto absolute right-0 bg-slate-950/75" style={{ left: placement.right, top: placement.top, height: placement.bottom - placement.top }} />
          <div className="absolute rounded-xl ring-2 ring-amber-300" data-testid="onboarding-highlight"
            style={{ left: placement.left, width: placement.right - placement.left, top: placement.top, height: placement.bottom - placement.top }} />
        </div>
      ) : null}
      <section ref={panel} role="dialog" aria-label={title} aria-describedby="onboarding-tip"
        className="pointer-events-auto absolute overflow-y-auto rounded-2xl border border-line bg-surface p-3 text-ink shadow-xl sm:p-4"
        style={placement ? { top: placement.panelTop, left: placement.panelLeft, width: placement.panelWidth, maxHeight: placement.maxPanelHeight }
          : { visibility: 'hidden', width: 'min(340px, calc(100vw - 24px))', maxHeight: '45dvh' }}>
        <div className={placement?.compact ? 'grid grid-cols-[1fr_auto] items-start gap-x-2 gap-y-1' : 'flex flex-col gap-2'}>
          <h2 ref={titleRef} tabIndex={-1} className="text-base font-extrabold">{title}</h2>
          <p id="onboarding-tip" className={placement?.compact ? 'col-span-2 row-start-2 text-sm' : 'text-sm'}>{description}</p>
          {retry ? <p role="alert" className="col-span-2 text-sm text-rose-800">Chưa đồng bộ được tiến độ hướng dẫn.</p> : null}
          <div className={placement?.compact ? 'col-start-2 row-start-1 flex flex-wrap gap-1' : 'flex flex-wrap gap-2'}>
            {retry ? <Button type="button" onClick={retry}>Thử lại</Button> : null}
            <Button type="button" variant="secondary" onClick={onLeave}>Để sau</Button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  )
}
