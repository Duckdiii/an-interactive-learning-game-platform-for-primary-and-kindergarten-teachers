import { AUDIO_BUTTON_HEIGHT, ILLUSTRATION_SIZE, STAGE_WIDTH } from '../common/mediaLayout'
import { minCardHeightFor } from '../matching/matchingLayout'
import type { DragDropDisplayItem, Bounds, Point } from './dragDropTypes'
import type { DropZone } from '../../types/game-dsl.types'

export const DEFAULT_ITEM_SIZE = 76
export const DEFAULT_CONFIRM_BUTTON_HEIGHT = 72
export const ITEM_SIZE = 76
export const CONFIRM_BUTTON_HEIGHT = 72
export const GAP = 16
export const PADDING = 20
export const LABEL_HEIGHT = 44
// Dải dành cho nhãn khay, vật nằm dưới dải này để không đè lên nhãn.
export const TRAY_LABEL_HEIGHT = 26
// Chỗ cho dòng báo lỗi nộp bài dưới nút xác nhận.
export const SUBMIT_ERROR_HEIGHT = 32

export interface ZoneLayout extends DropZone {
  bounds: Bounds
  colorIndex: number
}

export interface DragDropBoardLayout {
  width: number
  height: number
  promptY: number
  promptHeight: number
  illustrationY: number | null
  audioY: number | null
  zones: ZoneLayout[]
  zoneItemPositions: Record<string, Record<number, Point>>
  trayBounds: Bounds
  trayPositions: Record<string, Point>
  confirmY: number
  confirmHeight: number
  confirmWidth: number
  itemSize: number
}

export function isInsideZone(point: Point, bounds: Bounds): boolean {
  return (
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height
  )
}

export function computeDragDropLayout(params: {
  items: DragDropDisplayItem[]
  dropZones: DropZone[]
  hasAudio: boolean
  hasIllustration: boolean
  promptHeight?: number
  minTouchPx?: number
  scale?: number
  /** Số vật đang nằm trong từng rổ (id rổ → số vật). Bỏ trống: tính chiều cao rổ cho trường hợp xấu nhất. */
  zoneCounts?: Record<string, number>
}): DragDropBoardLayout {
  const {
    zoneCounts,
    items,
    dropZones,
    hasAudio,
    hasIllustration,
    promptHeight = 36,
    minTouchPx = 64,
    scale = 1,
  } = params

  const minTargetSize = minCardHeightFor(minTouchPx, scale > 0 ? scale : 1)
  const itemSize = Math.max(DEFAULT_ITEM_SIZE, minTargetSize)
  const confirmHeight = Math.max(DEFAULT_CONFIRM_BUTTON_HEIGHT, minTargetSize)
  const confirmWidth = Math.max(260, Math.round(260 * (confirmHeight / DEFAULT_CONFIRM_BUTTON_HEIGHT)))

  const width = STAGE_WIDTH
  let currentY = PADDING

  const promptY = currentY
  currentY += promptHeight + 12

  let illustrationY: number | null = null
  if (hasIllustration) {
    illustrationY = currentY
    currentY += ILLUSTRATION_SIZE + 12
  }

  let audioY: number | null = null
  if (hasAudio) {
    audioY = currentY
    currentY += AUDIO_BUTTON_HEIGHT + 16
  }

  // Bố trí DropZones (rổ)
  const zoneCount = dropZones.length
  const zoneColumns = zoneCount <= 2 ? zoneCount : zoneCount === 3 ? 3 : 2
  const zoneRows = Math.ceil(zoneCount / zoneColumns)

  const availableWidth = width - PADDING * 2
  const zoneWidth = (availableWidth - GAP * (zoneColumns - 1)) / zoneColumns

  const slotsPerRow = Math.max(1, Math.floor((zoneWidth - 16) / (itemSize + 8)))
  // Rổ co giãn theo số vật đang nằm trong rổ (tối thiểu 1 hàng); chưa biết thì tính trường hợp xấu nhất
  // (mọi vật vào cùng một rổ). Các rổ cùng hàng có chung chiều cao.
  const slotRowsOf = (zone: DropZone) =>
    Math.max(1, Math.ceil((zoneCounts ? (zoneCounts[zone.id] ?? 0) : items.length) / slotsPerRow))
  const zoneHeightOfRow: number[] = []
  const zoneTopOfRow: number[] = []
  let rowTop = currentY
  for (let row = 0; row < zoneRows; row++) {
    const rowZones = dropZones.slice(row * zoneColumns, (row + 1) * zoneColumns)
    const slotRows = Math.max(1, ...rowZones.map(slotRowsOf))
    zoneHeightOfRow.push(LABEL_HEIGHT + 12 + slotRows * (itemSize + 8) + 12)
    zoneTopOfRow.push(rowTop)
    rowTop += zoneHeightOfRow[row] + GAP
  }

  const zones: ZoneLayout[] = dropZones.map((zone, index) => {
    const col = index % zoneColumns
    const row = Math.floor(index / zoneColumns)
    return {
      ...zone,
      colorIndex: index,
      bounds: {
        x: PADDING + col * (zoneWidth + GAP),
        y: zoneTopOfRow[row],
        width: zoneWidth,
        height: zoneHeightOfRow[row],
      },
    }
  })

  // Tính trước toạ độ các slot trong từng zone
  const zoneItemPositions: Record<string, Record<number, Point>> = {}
  for (const zone of zones) {
    zoneItemPositions[zone.id] = {}
    const rowWidth = slotsPerRow * (itemSize + 8) - 8
    const startX = zone.bounds.x + Math.max(8, (zone.bounds.width - rowWidth) / 2)
    for (let i = 0; i < items.length; i++) {
      const col = i % slotsPerRow
      const row = Math.floor(i / slotsPerRow)
      const slotX = startX + col * (itemSize + 8)
      const slotY = zone.bounds.y + LABEL_HEIGHT + 10 + row * (itemSize + 8)
      zoneItemPositions[zone.id][i] = { x: slotX, y: slotY }
    }
  }

  currentY = rowTop + 8

  // Bố trí khay chứa (Tray)
  const trayColumns = Math.max(1, Math.floor((availableWidth - 20) / (itemSize + GAP)))
  const trayRows = Math.max(1, Math.ceil(items.length / trayColumns))
  const trayHeight = TRAY_LABEL_HEIGHT + trayRows * (itemSize + GAP)
  const trayY = currentY

  const trayPositions: Record<string, Point> = {}
  items.forEach((item, index) => {
    const row = Math.floor(index / trayColumns)
    const rowCount = Math.min(trayColumns, items.length - row * trayColumns)
    const rowWidth = rowCount * itemSize + (rowCount - 1) * GAP
    const startX = (width - rowWidth) / 2
    trayPositions[item.id] = {
      x: startX + (index % trayColumns) * (itemSize + GAP),
      y: trayY + TRAY_LABEL_HEIGHT + row * (itemSize + GAP),
    }
  })

  currentY += trayHeight + 16

  // Nút xác nhận «Xong rồi!»
  const confirmY = currentY
  currentY += confirmHeight + SUBMIT_ERROR_HEIGHT + PADDING

  return {
    width,
    height: currentY,
    promptY,
    promptHeight,
    illustrationY,
    audioY,
    zones,
    zoneItemPositions,
    trayBounds: {
      x: PADDING,
      y: trayY,
      width: availableWidth,
      height: trayHeight,
    },
    trayPositions,
    confirmY,
    confirmHeight,
    confirmWidth,
    itemSize,
  }
}
