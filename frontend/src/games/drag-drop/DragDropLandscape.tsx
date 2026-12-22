import { useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { viText } from '../../constants/viText'
import type { DropZone } from '../../types/game-dsl.types'
import type { DragDropDisplayItem } from './dragDropTypes'
import type { DragDropState } from './dragDropReducer'
import { canSubmit } from './dragDropReducer'
import { nearestWithin } from '../../utils/snap'

interface DragDropLandscapeProps {
  prompt: string
  imageUrl?: string
  onReplay?: () => void
  items: DragDropDisplayItem[]
  zones: DropZone[]
  tableId?: string
  state: DragDropState
  progress?: ReactNode
  disabled: boolean
  correctZoneByItem: ReadonlyMap<string, string>
  onItem: (itemId: string) => void
  onZone: (zoneId: string) => void
  onDrop: (itemId: string, zoneId?: string) => void
  onSubmit: () => void
}

interface DragGesture {
  item: DragDropDisplayItem
  x: number
  y: number
  moved: boolean
}

const itemName = (item: DragDropDisplayItem) => item.text || item.visualPrompt || 'Hình minh họa'

function landscapeButtonAction(action: () => void) {
  return {
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => { if (event.button === 0) action() },
    onClick: (event: MouseEvent<HTMLButtonElement>) => { if (event.detail === 0) action() },
  }
}

export default function DragDropLandscape({
  prompt, imageUrl, onReplay, items, zones, tableId, state, progress, disabled, correctZoneByItem,
  onItem, onZone, onDrop, onSubmit,
}: DragDropLandscapeProps) {
  const locked = state.locked || state.submitting || disabled
  const bagId = tableId && zones[0].id
  const inBag = tableId ? items.filter((item) => state.placements[item.id] === bagId) : []
  const tray = tableId ? items.filter((item) => state.placements[item.id] !== bagId) : items
  const surface = useRef<HTMLDivElement>(null)
  const gestures = useRef(new Map<number, DragGesture>())
  const draggedItem = useRef<string | null>(null)
  const ghost = useRef<HTMLDivElement>(null)
  const ghostImage = useRef<HTMLImageElement>(null)
  const ghostLabel = useRef<HTMLSpanElement>(null)

  const press = (event: PointerEvent<HTMLButtonElement>, item: DragDropDisplayItem) => {
    if (locked || event.button !== 0) return
    draggedItem.current = null
    event.currentTarget.setPointerCapture?.(event.pointerId)
    gestures.current.set(event.pointerId, { item, x: event.clientX, y: event.clientY, moved: false })
  }

  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = gestures.current.get(event.pointerId)
    if (!gesture || !ghost.current) return
    if (!gesture.moved && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) >= 8) {
      gesture.moved = true
      surface.current?.setAttribute('data-dragging', '')
      event.currentTarget.setAttribute('data-drag-lifted', '')
    }
    if (!gesture.moved) return
    if (ghost.current.dataset.item !== gesture.item.id) {
      ghost.current.dataset.item = gesture.item.id
      if (ghostLabel.current) ghostLabel.current.textContent = itemName(gesture.item)
      if (ghostImage.current) {
        ghostImage.current.hidden = !gesture.item.imageUrl
        if (gesture.item.imageUrl) ghostImage.current.src = gesture.item.imageUrl
        else ghostImage.current.removeAttribute('src')
      }
    }
    ghost.current.style.transform = `translate(${event.clientX + 12}px, ${event.clientY - 30}px)`
    ghost.current.hidden = false
  }

  const finish = (event: PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const gesture = gestures.current.get(event.pointerId)
    gestures.current.delete(event.pointerId)
    if (!gesture) return
    event.currentTarget.removeAttribute('data-drag-lifted')
    if (!gesture.moved) {
      if (!cancelled && !locked && event.pointerType === 'touch') {
        draggedItem.current = gesture.item.id
        onItem(gesture.item.id)
      }
      return
    }
    if (ghost.current?.dataset.item === gesture.item.id) ghost.current.hidden = true
    if (![...gestures.current.values()].some((entry) => entry.moved)) {
      surface.current?.removeAttribute('data-dragging')
    }
    if (cancelled || locked) return
    draggedItem.current = gesture.item.id
    const hit = document.elementFromPoint(event.clientX, event.clientY)
    // Thả trên khay là cất lại, không hút.
    const zone = hit?.closest<HTMLElement>('[data-drag-zone]') ?? (hit?.closest('[data-drag-tray]') ? undefined : nearestWithin(event.clientX, event.clientY, [...(surface.current?.querySelectorAll<HTMLElement>('[data-drag-zone]') ?? [])], (node) => node.getBoundingClientRect()))
    onDrop(gesture.item.id, zone && surface.current?.contains(zone) ? zone.dataset.dragZone : undefined)
  }

  return (
    <div ref={surface} data-landscape-game="drag-drop" className={`grid w-full min-w-0 grid-cols-[minmax(105px,19%)_minmax(0,1fr)] items-center gap-3 px-2 py-1 ${tableId ? 'schoolbag-drag' : ''}`}>
      <div className="landscape-paper flex min-w-0 flex-col items-stretch gap-1.5 rounded-xl p-2 text-center">
        {imageUrl && !tableId && <img className="mx-auto h-9 max-w-full object-contain" src={imageUrl} alt="" />}
        <p className="text-sm font-black leading-tight">{prompt}</p>
        {progress ?? <p role="status" className="text-xs font-bold leading-tight">{state.result
          ? state.result.isCorrect ? viText.player.dragDrop.allCorrect : viText.player.dragDrop.tryAgain
          : state.submitFailed ? viText.player.dragDrop.submitFailed
            : tableId ? `${inBag.length} vật trong cặp` : `${Object.keys(state.placements).length} / ${items.length} đã đặt`}</p>}
        {onReplay && <button type="button" className="landscape-tile min-h-11 rounded-lg px-1 text-xs font-bold"
          onClick={onReplay}>{viText.player.questionAudioReplay}</button>}
        {!state.locked && <button type="button" className="landscape-tile min-h-11 rounded-lg px-1 text-sm font-black disabled:opacity-60"
          disabled={locked || (tableId ? inBag.length === 0 && Object.keys(state.placements).length === 0 : !canSubmit(state.placements, items.length))} {...landscapeButtonAction(onSubmit)}>
          {state.submitting ? 'Đang chấm…' : 'Xong rồi!'}
        </button>}
      </div>
      <div className={`grid min-w-0 grid-cols-2 gap-3 ${tableId ? 'items-center' : 'items-stretch'}`}>
        <div role="group" aria-label="Khay đồ vật" data-drag-tray
          className={`grid min-w-0 auto-rows-fr gap-1.5 ${items.length > 6 ? 'grid-cols-4' : 'grid-cols-3'}`}>
          {tray.map((item) => {
            const zone = zones.find((o) => o.id === (state.placements[item.id] ?? tableId))
            const correctZone = state.result ? zones.find((o) => o.id === correctZoneByItem.get(item.id)) : undefined
            const misplaced = Boolean(correctZone && correctZone.id !== zone?.id)
            const placedCorrectly = zone && !tableId && (state.result?.isCorrect || correctZone?.id === zone.id)
            const selected = item.id === state.selectedItemId
            return (
              <button key={item.id} type="button" data-drag-item={item.id} aria-pressed={selected}
                aria-label={zone && !tableId ? `${itemName(item)}, đã đặt vào ${zone.label}` : itemName(item)}
                disabled={locked}
                className={`landscape-tile relative flex min-h-16 min-w-0 touch-none flex-col items-center justify-center rounded-xl border-2 px-1 py-1 text-center text-xs font-bold leading-tight break-words ${selected ? 'ring-2 ring-amber-300' : ''} ${misplaced ? 'landscape-wrong landscape-shake' : zone && !tableId ? `landscape-pop ${placedCorrectly ? 'landscape-correct' : ''}` : ''}`}
                onPointerDown={(event) => press(event, item)} onPointerMove={move} onPointerUp={finish}
                onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => finish(event, true)}
                onClick={(event) => {
                  if (draggedItem.current === item.id && event.detail !== 0) {
                    draggedItem.current = null
                    return
                  }
                  onItem(item.id)
                }}>
                {item.imageUrl && <img className={tableId ? 'schoolbag-supply object-contain' : 'h-7 w-8 object-contain'} src={item.imageUrl} alt="" draggable={false}
                  onError={(event) => { event.currentTarget.hidden = true }} />}
                <span>{itemName(item)}</span>
                {misplaced && correctZone ? <small>{viText.player.dragDrop.correctZoneLabel(correctZone.label)}</small> :
                  zone && !tableId ? <small className="font-normal">{zone.label}</small> : null}
              </button>
            )
          })}
        </div>
        {tableId ? (
          <div className="schoolbag-scene relative mx-auto w-full overflow-hidden rounded-xl">
            <img className="block w-full" src={imageUrl} alt="" draggable={false} />
            <button type="button" data-drag-zone={bagId} aria-label={zones[0].label}
              data-drop-ready={state.selectedItemId && !locked ? 'true' : undefined}
              className="absolute inset-y-[14%] right-[6%] left-[48%] touch-manipulation rounded-xl focus-visible:ring-4 focus-visible:ring-amber-300"
              disabled={locked} {...landscapeButtonAction(() => onZone(zones[0].id))} />
            <div className="pointer-events-none absolute right-[8%] bottom-[22%] left-[46%] flex flex-wrap justify-center gap-1">
              {inBag.map((item) => (
                <button key={item.id} type="button" disabled={locked} data-drag-zone={bagId}
                  aria-label={state.selectedItemId ? zones[0].label : `Lấy ${itemName(item)} ra khỏi cặp`}
                  className={`landscape-drop-landed pointer-events-auto grid min-h-11 min-w-11 touch-manipulation place-items-center rounded-lg bg-white/85 text-xs ${state.result && correctZoneByItem.get(item.id) !== bagId ? 'landscape-wrong' : ''}`}
                  {...landscapeButtonAction(() => state.selectedItemId ? onZone(zones[0].id) : onDrop(item.id))}>
                  {item.imageUrl ? <img className="schoolbag-supply object-contain" src={item.imageUrl} alt="" /> : itemName(item)}
                </button>
              ))}
            </div>
          </div>
        ) : <div role="group" aria-label="Các vùng thả" className={`grid min-w-0 gap-1.5 ${zones.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {zones.map((zone) => {
            const placed = items.filter((item) => state.placements[item.id] === zone.id)
            return (
              <button key={zone.id} type="button" data-drag-zone={zone.id}
                data-drop-ready={state.selectedItemId && !locked ? 'true' : undefined}
                className={`landscape-paper flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-1 py-1 text-center text-xs font-bold break-words ${state.selectedItemId ? 'ring-1 ring-amber-300' : ''}`}
                disabled={locked} onClick={() => onZone(zone.id)}>
                <span>{zone.label}</span>
                {placed.length > 0 && <span className="flex flex-wrap justify-center gap-1">
                  {placed.map((item) => item.imageUrl
                    ? <img key={item.id} className="landscape-drop-landed h-5 w-5 object-contain" src={item.imageUrl} alt="" draggable={false}
                      onError={(event) => { event.currentTarget.hidden = true }} />
                    : <span key={item.id} className="landscape-drop-landed text-[0.65rem]">{itemName(item)}</span>)}
                </span>}
              </button>
            )
          })}
        </div>}
      </div>
      {createPortal(<div ref={ghost} hidden aria-hidden="true"
        className="landscape-drag-ghost pointer-events-none fixed top-0 left-0 z-50 rounded-lg px-3 py-2 text-sm font-bold">
        <img ref={ghostImage} hidden alt="" onError={(event) => { event.currentTarget.hidden = true }} />
        <span ref={ghostLabel} />
      </div>, document.body)}
    </div>
  )
}
