import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { viText } from '../../constants/viText'
import type { MatchingView } from './matchingTypes'
import type { MatchingState } from './matchingReducer'
import { canSubmit } from './matchingReducer'
import type { MatchingResult } from './matchingResult'
import { missingCorrectLinks, verdictOfLink } from './matchingResult'
import { sideDisplay } from './matchingView'
import './matchingLandscape.css'

interface MatchingLandscapeProps {
  view: MatchingView
  state: MatchingState
  result: MatchingResult | null
  progress?: ReactNode
  heading?: string
  imageUrl?: string
  onReplay?: () => void
  disabled: boolean
  linkColors: readonly string[]
  correctColor: string
  wrongColor: string
  onLeft: (id: string) => void
  onRight: (id: string) => void
  onSubmit: () => void
}

interface LinkPoint {
  left: number
  right: number
  y: number
}

export default function MatchingLandscape({
  view, state, result, progress, heading, imageUrl, onReplay, disabled, linkColors, correctColor, wrongColor,
  onLeft, onRight, onSubmit,
}: MatchingLandscapeProps) {
  const surface = useRef<HTMLDivElement>(null)
  const [points, setPoints] = useState<{ left: LinkPoint[]; right: LinkPoint[] } | null>(null)
  const [failed, setFailed] = useState<Record<string, true>>({})

  useLayoutEffect(() => {
    const board = surface.current
    if (!board) return
    const measure = () => {
      const frame = board.getBoundingClientRect()
      if (!frame.width || !frame.height) return
      const bySide = (side: 'left' | 'right') => [...board.querySelectorAll<HTMLButtonElement>(`[data-side="${side}"]`)].map((button) => {
        const rect = button.getBoundingClientRect()
        return {
          left: 100 * (rect.left - frame.left) / frame.width,
          right: 100 * (rect.right - frame.left) / frame.width,
          y: 100 * (rect.top + rect.height / 2 - frame.top) / frame.height,
        }
      })
      setPoints({ left: bySide('left'), right: bySide('right') })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(board)
    return () => observer.disconnect()
  }, [view])

  const locked = disabled || state.phase !== 'pairing'
  const links = [
    ...state.links.map((link) => ({ ...link, missing: false })),
    ...(result ? missingCorrectLinks(state.links, result).map((link) => ({ ...link, missing: true })) : []),
  ]
  const group = (side: 'left' | 'right') => {
    const isLeft = side === 'left'
    const items = isLeft ? view.leftItems : view.rightItems
    return (
      <div role="group" aria-label={isLeft ? 'Cột trái' : 'Cột phải'}
        className={`grid min-w-0 gap-1.5 ${items.length > 3 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {items.map((item) => {
          const id = `${side}-${item.id}`
          const selected = isLeft && state.selectedLeftId === item.id
          const link = state.links.find((l) => (isLeft ? l.leftPairId : l.rightPairId) === item.id)
          const linkedLeft = link ? view.leftItems.findIndex((o) => o.id === link.leftPairId) : -1
          const verdict = result && link ? verdictOfLink(link, result) : undefined
          const { text, hasImage } = sideDisplay(item.content, failed[id])
          const label = text || item.content.visualPrompt || 'Hình minh họa'
          const border = verdict ? (verdict === 'correct' ? correctColor : wrongColor) : linkedLeft >= 0 ? linkColors[linkedLeft % linkColors.length] : undefined
          return (
            <button key={item.id} type="button" data-side={side} aria-pressed={selected || Boolean(link)}
              aria-label={label}
              className={`landscape-tile relative flex min-h-[64px] min-w-16 items-center justify-center gap-1.5 rounded-xl border-2 px-1.5 py-1 text-center text-sm font-bold leading-tight break-words ${selected ? 'ring-2 ring-amber-300' : ''} ${verdict ? `landscape-${verdict} ${verdict === 'correct' ? 'landscape-pop' : 'landscape-shake'}` : ''}`}
              style={border ? { borderColor: border } : undefined}
              disabled={locked} onClick={() => (isLeft ? onLeft : onRight)(item.id)}>
              {hasImage && <img className="h-10 max-w-[35%] shrink-0 object-contain" src={item.content.imageUrl} alt=""
                onError={() => setFailed((previous) => ({ ...previous, [id]: true }))} />}
              {text ? <span className="min-w-0">{text}</span> : null}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div data-landscape-game="matching" className="grid w-full min-w-0 grid-cols-[minmax(115px,21%)_minmax(0,1fr)] items-center gap-3 px-2 py-1">
      <div className="landscape-paper flex min-w-0 flex-col items-stretch gap-1.5 rounded-xl p-2 text-center">
        {imageUrl && <img className="mx-auto h-9 max-w-full object-contain" src={imageUrl} alt="" />}
        <p className="text-sm font-black leading-tight">{heading ?? 'Nối từng cặp phù hợp'}</p>
        {progress ?? <p role="status" className="text-xs font-bold">{state.links.length} / {view.leftItems.length} cặp</p>}
        {onReplay && <button type="button" className="landscape-tile min-h-11 rounded-lg px-1 text-xs font-bold"
          onClick={onReplay}>{viText.player.questionAudioReplay}</button>}
        {state.phase !== 'done' && <button type="button" className="landscape-tile min-h-11 rounded-lg px-1 text-sm font-black disabled:opacity-60"
          disabled={locked || !canSubmit(state, view.leftItems.length)} onClick={onSubmit}>
          {state.phase === 'submitting' ? 'Đang chấm…' : 'Xong rồi!'}
        </button>}
      </div>
      <div ref={surface} className="relative isolate grid min-w-0 grid-cols-[minmax(0,42%)_minmax(0,42%)] justify-between">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible"
          viewBox="0 0 100 100" preserveAspectRatio="none">
          {links.map((link) => {
            const index = view.leftItems.findIndex((o) => o.id === link.leftPairId)
            const end = view.rightItems.findIndex((o) => o.id === link.rightPairId)
            const from = points?.left[index]
            const to = points?.right[end]
            if (!from || !to) return null
            const color = result ? (verdictOfLink(link, result) === 'correct' || link.missing ? correctColor : wrongColor) : linkColors[index % linkColors.length]
            return <path key={`${link.leftPairId}-${link.rightPairId}-${link.missing}`} data-matching-line=""
              className={result ? undefined : 'matching-link-draw'} pathLength="1"
              d={`M ${from.right} ${from.y} C 48 ${from.y}, 52 ${to.y}, ${to.left} ${to.y}`}
              fill="none" stroke={color} strokeWidth={4} vectorEffect="non-scaling-stroke"
              strokeDasharray={link.missing ? '0.04 0.024' : undefined} strokeLinecap="round" />
          })}
        </svg>
        {group('left')}
        {group('right')}
      </div>
    </div>
  )
}
