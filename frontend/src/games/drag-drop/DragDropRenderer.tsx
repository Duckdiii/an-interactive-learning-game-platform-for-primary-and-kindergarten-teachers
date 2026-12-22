import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Group, Image as KonvaImage, Layer, Rect } from 'react-konva'
import Text from '../common/CanvasText'
import { useCanvasFont } from '../common/useCanvasFont'
import useImage from 'use-image'
import { viText } from '../../constants/viText'
import ConfirmButton from '../common/ConfirmButton'
import { measureWrappedTextHeight } from '../common/measureText'
import { STAGE_WIDTH } from '../common/mediaLayout'
import QuestionAudioButton from '../common/QuestionAudioButton'
import QuestionIllustration from '../common/QuestionIllustration'
import ResponsiveStage from '../common/ResponsiveStage'
import OrchardProgress from '../common/OrchardProgress'
import { useTheme } from '../../player/theme/useTheme'
import { playOrchardCue } from '../common/orchardCues'
import { useFeedback } from '../common/useFeedback'
import { useGamePalette } from '../common/useGamePalette'
import { useIllustration } from '../common/useIllustration'
import { useQuestionAudio } from '../common/useQuestionAudio'
import {
  computeDragDropLayout,
  isInsideZone,
} from './dragDropLayout'
import { resolveAssetUrl } from '../../utils/assetResolver'
import { schoolbagDragScene } from '../../utils/schoolbag'
import { useDomLayout } from '../common/useDomLayout'
import { nearestWithin, SNAP_MARGIN } from '../../utils/snap'
import DragDropLandscape from './DragDropLandscape'
import { canSubmit, createDragDropState, dragDropReducer } from './dragDropReducer'
import type { DragDropAnswerResult, DragDropDisplayItem, DragDropRendererProps, Point } from './dragDropTypes'

function ItemIllustration({ url, x, y, size }: { url: string; x: number; y: number; size: number }) {
  const [img] = useImage(url)
  if (!img) return null
  return <KonvaImage image={img} x={x} y={y} width={size} height={size} cornerRadius={10} listening={false} />
}

export default function DragDropRenderer(props: DragDropRendererProps) {
  const { question, mode, disabled } = props
  const compact = useDomLayout()
  const schoolbag = question.imageUrl === schoolbagDragScene && question.dropZones.length === 2
  const tableId = schoolbag ? question.dropZones[1].id : undefined
  const palette = useGamePalette()
  const { showFeedback } = useFeedback()
  const promptText = question.audioText ?? viText.player.dragDrop.prompt
  const font = useCanvasFont()

  const promptHeight = useMemo(() => {
    return (
      measureWrappedTextHeight({
        text: promptText,
        fontSize: 24,
        width: STAGE_WIDTH - 40,
        fontStyle: 'bold',
        fontFamily: font,
      }) ?? 36
    )
  }, [promptText, font])

  const items = useMemo<DragDropDisplayItem[]>(() => {
    return question.items.map((item) => ({
      id: item.id,
      text: item.text,
      visualPrompt: item.visualPrompt,
      imageUrl: item.imageUrl || resolveAssetUrl(item.text, item.visualPrompt) || undefined,
      targetZoneId: 'targetZoneId' in item ? (item.targetZoneId as string) : undefined,
    }))
  }, [question.items])

  const [scale, setScale] = useState(1)

  const initialPlacements = useMemo(() => {
    if (mode === 'review' && 'placements' in props && props.placements) {
      const map: Record<string, string> = {}
      props.placements.forEach((p) => {
        map[p.itemId] = p.zoneId
      })
      return map
    }
    return {}
  }, [mode, props])

  const [state, dispatch] = useReducer(
    dragDropReducer,
    undefined,
    () => createDragDropState(initialPlacements, mode === 'review'),
  )

  // Rổ co giãn theo số vật đang nằm trong rổ nên canvas thấp khi chưa xếp nhiều vật.
  const zoneCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const zoneId of Object.values(state.placements)) counts[zoneId] = (counts[zoneId] ?? 0) + 1
    return counts
  }, [state.placements])

  const layout = useMemo(
    () =>
      computeDragDropLayout({
        items,
        dropZones: question.dropZones,
        hasAudio: Boolean(question.audioUrl),
        hasIllustration: Boolean(question.imageUrl),
        promptHeight,
        minTouchPx: props.minTouchPx,
        scale,
        zoneCounts,
      }),
    [items, question.dropZones, question.audioUrl, question.imageUrl, promptHeight, props.minTouchPx, scale, zoneCounts],
  )

  // Reset khi đổi câu hoặc giáo viên sửa danh sách vật trong Editor (câu giữ nguyên id).
  const questionKey = [question.id, ...items.map((item) => item.id)].join('|')
  const lastQuestionKey = useRef(questionKey)
  useEffect(() => {
    if (lastQuestionKey.current !== questionKey) {
      lastQuestionKey.current = questionKey
      dispatch({ type: 'RESET' })
    }
  }, [questionKey])

  // Cập nhật placements ở chế độ review khi prop đổi
  useEffect(() => {
    if (mode === 'review') {
      dispatch({ type: 'SYNC_REVIEW', placements: initialPlacements })
    }
  }, [mode, initialPlacements])

  const playAudio = useQuestionAudio(question.audioUrl, { ttsText: schoolbag ? question.audioText : undefined })
  const illustration = useIllustration(question.imageUrl)

  const handleDragEnd = useCallback(
    (itemId: string, pos: Point) => {
      if (state.locked || disabled) return
      const center: Point = { x: pos.x + layout.itemSize / 2, y: pos.y + layout.itemSize / 2 }
      const home = layout.trayPositions[itemId]
      const targetZone = layout.zones.find((z) => isInsideZone(center, z.bounds))
        // Vật còn quanh chỗ cũ trong khay thì chỉ là chạm trượt tay, không hút.
        ?? (home && Math.hypot(pos.x - home.x, pos.y - home.y) < layout.itemSize
          ? undefined
          : nearestWithin(center.x, center.y, layout.zones, (z) => z.bounds, SNAP_MARGIN / 2))

      if (targetZone) {
        playOrchardCue('basket')
        dispatch({ type: 'PLACE_ITEM', itemId, zoneId: targetZone.id })
      } else {
        // Rơi ra ngoài: nếu đang ở trong zone thì trả về khay
        if (state.placements[itemId]) {
          dispatch({ type: 'UNPLACE_ITEM', itemId })
        }
      }
    },
    [layout.zones, layout.itemSize, layout.trayPositions, state.locked, state.placements, disabled],
  )

  const handleItemTap = useCallback(
    (itemId: string) => {
      if (state.locked || disabled) return

      const zoneId = state.placements[itemId]
      if (zoneId) {
        // Đang chọn vật khác mà chạm trúng vật trong rổ: trẻ đang nhắm vào rổ đó, đặt vật đang chọn vào.
        if (state.selectedItemId) {
          playOrchardCue('basket')
          dispatch({ type: 'PLACE_ITEM', itemId: state.selectedItemId, zoneId })
        } else {
          dispatch({ type: 'UNPLACE_ITEM', itemId })
        }
        return
      }

      // Nếu item ở khay -> chọn/bỏ chọn
      dispatch({ type: 'SELECT_ITEM', itemId })
    },
    [state.locked, state.placements, state.selectedItemId, disabled],
  )

  const handleZoneTap = useCallback(
    (zoneId: string) => {
      if (state.locked || disabled) return
      if (state.selectedItemId) {
        playOrchardCue('basket')
        dispatch({ type: 'PLACE_ITEM', itemId: state.selectedItemId, zoneId })
      }
    },
    [state.locked, state.selectedItemId, disabled],
  )

  const handleSubmit = useCallback(async () => {
    const ready = tableId ? Object.keys(state.placements).length > 0 : canSubmit(state.placements, items.length)
    if (!ready || state.locked || state.submitting || disabled) {
      return
    }

    // Trong mẫu Soạn cặp, vật chưa di chuyển nằm trên bàn ngay từ đầu.
    const placements = tableId
      ? items.map(({ id }) => [id, state.placements[id] ?? tableId] as const)
      : Object.entries(state.placements)
    const placementList = placements.map(([itemId, zoneId]) => ({ itemId, zoneId }))

    if (mode === 'preview') {
      const isCorrect = items.every((item) => (state.placements[item.id] ?? tableId) === item.targetZoneId)
      const correctPlacements = items
        .filter((item) => item.targetZoneId)
        .map((item) => ({ itemId: item.id, zoneId: item.targetZoneId! }))

      const result: DragDropAnswerResult = { isCorrect, correctPlacements }
      dispatch({ type: 'SUBMIT_SUCCESS', result })
      showFeedback(isCorrect)
      props.onAnswered?.(placementList)
    } else if (mode === 'play') {
      dispatch({ type: 'START_SUBMIT' })
      try {
        const result = await props.onAnswered(placementList)
        dispatch({ type: 'SUBMIT_SUCCESS', result })
        showFeedback(result.isCorrect)
      } catch {
        dispatch({ type: 'SUBMIT_ERROR' })
      }
    }
  }, [state.placements, state.locked, state.submitting, items, mode, props, showFeedback, disabled, tableId])

  // Gom các item theo từng zone để tính vị trí hiển thị trong zone
  const itemsByZone = useMemo(() => {
    const map: Record<string, DragDropDisplayItem[]> = {}
    question.dropZones.forEach((z) => {
      map[z.id] = []
    })
    items.forEach((item) => {
      const zoneId = state.placements[item.id]
      if (zoneId && map[zoneId]) {
        map[zoneId].push(item)
      }
    })
    return map
  }, [items, question.dropZones, state.placements])

  const zoneById = useMemo(() => new Map(question.dropZones.map((z) => [z.id, z])), [question.dropZones])

  const correctZoneByItem = useMemo(() => {
    const map = new Map<string, string>()
    if (state.result?.correctPlacements) {
      for (const p of state.result.correctPlacements) {
        map.set(p.itemId, p.zoneId)
      }
    } else if (mode === 'review' && 'correctPlacements' in props && props.correctPlacements) {
      for (const p of props.correctPlacements) {
        map.set(p.itemId, p.zoneId)
      }
    } else if (mode === 'preview') {
      for (const item of items) {
        if (item.targetZoneId) {
          map.set(item.id, item.targetZoneId)
        }
      }
    }
    return map
  }, [state.result, mode, props, items])

  const orchard = useTheme().id === 'farm' && mode !== 'review'
  const placements = Object.entries(state.placements)
  const earned = state.result?.isCorrect ? placements.length
    : state.result?.correctPlacements?.length
      ? placements.filter(([itemId, zoneId]) => correctZoneByItem.get(itemId) === zoneId).length
      : null
  const gardenProgress = orchard ? (
    <OrchardProgress kind="basket" earned={state.result ? earned : 0} total={items.length}
      label={earned !== null ? `${earned} / ${items.length} vật đúng`
        : state.result ? viText.player.dragDrop.tryAgain : state.submitFailed ? viText.player.dragDrop.submitFailed
          : `${placements.length} / ${items.length} đã đặt`} />
  ) : null

  if ((compact || schoolbag) && mode !== 'review') {
    return <DragDropLandscape prompt={promptText} imageUrl={schoolbag ? question.imageUrl : illustration.image?.src}
      onReplay={question.audioUrl || (schoolbag && question.audioText) ? playAudio : undefined}
      items={items} zones={question.dropZones} tableId={tableId}
      state={state} progress={schoolbag ? undefined : gardenProgress} disabled={Boolean(disabled)} correctZoneByItem={correctZoneByItem}
      onItem={handleItemTap} onZone={handleZoneTap} onSubmit={handleSubmit}
      onDrop={(itemId, zoneId) => {
        if (state.locked || state.submitting || disabled) return
        if (zoneId) {
          playOrchardCue('basket')
          dispatch({ type: 'PLACE_ITEM', itemId, zoneId })
        } else if (state.placements[itemId]) {
          dispatch({ type: 'UNPLACE_ITEM', itemId })
        }
      }} />
  }

  return (
    <>
    {gardenProgress && <div className="orchard-progress-edge">{gardenProgress}</div>}
    <ResponsiveStage width={layout.width} height={layout.height} onScaleChange={setScale}>
      <Layer>
        {/* Nền toàn màn */}
        <Rect width={layout.width} height={layout.height} fill={palette.page} listening={false} />

        {/* Tiêu đề / Lời nhắc */}
        <Text
          text={promptText}
          fontSize={24}
          fontStyle="bold"
          fill={palette.ink}
          x={20}
          y={layout.promptY}
          width={layout.width - 40}
          align="center"
          listening={false}
        />

        {/* Nút nghe lại */}
        {layout.audioY !== null && <QuestionAudioButton y={layout.audioY} onPress={playAudio} />}

        {/* Ảnh minh hoạ câu hỏi nếu có */}
        {layout.illustrationY !== null && (
          <QuestionIllustration image={illustration.image} y={layout.illustrationY} />
        )}

        {/* Các DropZones (rổ phân loại) */}
        {layout.zones.map((zone) => {
          const zoneColor = palette.linkColors[zone.colorIndex % palette.linkColors.length]
          const isTargeted = Boolean(state.selectedItemId)

          return (
            <Group
              key={zone.id}
              x={zone.bounds.x}
              y={zone.bounds.y}
              onClick={() => handleZoneTap(zone.id)}
              onTap={() => handleZoneTap(zone.id)}
            >
              {/* Thân rổ */}
              <Rect
                width={zone.bounds.width}
                height={zone.bounds.height}
                cornerRadius={18}
                fill={palette.surface}
                stroke={isTargeted ? palette.accent : zoneColor}
                strokeWidth={isTargeted ? 4 : 3}
                dash={isTargeted ? [8, 4] : undefined}
              />

              {/* Thanh nhãn phía trên rổ */}
              <Rect
                width={zone.bounds.width}
                height={40}
                cornerRadius={[18, 18, 0, 0]}
                fill={zoneColor}
                listening={false}
              />
              {Boolean(resolveAssetUrl(zone.label)) && (
                <ItemIllustration url={resolveAssetUrl(zone.label)!} x={12} y={6} size={28} />
              )}
              <Text
                text={zone.label}
                fontSize={20}
                fontStyle="bold"
                fill={palette.surface}
                width={zone.bounds.width}
                height={40}
                align="center"
                verticalAlign="middle"
                listening={false}
              />
            </Group>
          )
        })}

        {/* Khay chứa vật thể chưa phân loại */}
        <Group x={layout.trayBounds.x} y={layout.trayBounds.y}>
          <Rect
            width={layout.trayBounds.width}
            height={layout.trayBounds.height}
            cornerRadius={16}
            fill={palette.surface}
            stroke={palette.disabledStroke}
            strokeWidth={2}
            dash={[6, 4]}
            listening={false}
          />
          <Text
            text={viText.player.dragDrop.trayTitle}
            fontSize={14}
            fill={palette.inkSoft}
            x={16}
            y={6}
            listening={false}
          />
        </Group>

        {/* Render các vật thể (Draggable items) */}
        {items.map((item) => {
          const zoneId = state.placements[item.id]
          const isPlaced = Boolean(zoneId)
          const isSelected = state.selectedItemId === item.id

          let itemPos: Point
          if (isPlaced) {
            const indexInZone = itemsByZone[zoneId]?.findIndex((i) => i.id === item.id) ?? 0
            itemPos = layout.zoneItemPositions[zoneId]?.[indexInZone] ?? { x: 0, y: 0 }
          } else {
            itemPos = layout.trayPositions[item.id] ?? { x: 0, y: 0 }
          }

          // Kiểm tra xem vị trí đặt đúng hay sai ở review / sau khi nộp
          const targetCorrectZoneId = correctZoneByItem.get(item.id)
          const isFinishedOrReview = state.locked || mode === 'review'
          const isMisplaced =
            isFinishedOrReview &&
            Boolean(targetCorrectZoneId && zoneId && targetCorrectZoneId !== zoneId)
          const targetCorrectZone = targetCorrectZoneId ? zoneById.get(targetCorrectZoneId) : null

          return (
            <Group
              key={item.id}
              x={itemPos.x}
              y={itemPos.y}
              draggable={!state.locked && !disabled}
              onClick={() => handleItemTap(item.id)}
              onTap={() => handleItemTap(item.id)}
              onDragStart={(e) => {
                e.target.moveToTop()
              }}
              onDragEnd={(e) => {
                if (e.evt && !e.evt.type.endsWith('cancel')) {
                  handleDragEnd(item.id, { x: e.target.x(), y: e.target.y() })
                }
                // Đặt lại toạ độ node để Konva vẽ lại ở vị trí quy định của Reducer
                e.target.position({ x: itemPos.x, y: itemPos.y })
              }}
            >
              <Rect
                width={layout.itemSize}
                height={layout.itemSize}
                cornerRadius={Math.round(14 * Math.min(1.4, layout.itemSize / 76))}
                fill={isMisplaced ? palette.wrongFill : palette.surface}
                stroke={
                  isSelected
                    ? palette.accent
                    : isMisplaced
                      ? palette.wrongLine
                      : palette.outline
                }
                strokeWidth={isSelected ? 4 : isMisplaced ? 3 : 2}
                shadowColor={palette.ink}
                shadowBlur={isSelected ? 8 : 4}
                shadowOpacity={isSelected ? 0.25 : 0.1}
                shadowOffset={{ x: 0, y: 2 }}
              />

              {item.imageUrl && item.text ? (
                <>
                  <ItemIllustration
                    url={item.imageUrl}
                    x={Math.round((layout.itemSize - Math.round(layout.itemSize * 0.52)) / 2)}
                    y={6}
                    size={Math.round(layout.itemSize * 0.52)}
                  />
                  <Text
                    text={item.text}
                    fontSize={Math.round(13 * Math.min(1.4, layout.itemSize / 76))}
                    fontStyle="bold"
                    fill={palette.ink}
                    width={layout.itemSize - 8}
                    height={Math.round(layout.itemSize * 0.38)}
                    x={4}
                    y={Math.round(layout.itemSize * 0.56)}
                    align="center"
                    verticalAlign="middle"
                    wrap="word"
                    listening={false}
                  />
                </>
              ) : item.imageUrl ? (
                <ItemIllustration url={item.imageUrl} x={6} y={6} size={layout.itemSize - 12} />
              ) : (
                <Text
                  text={item.text ?? item.visualPrompt ?? ''}
                  fontSize={Math.round(16 * Math.min(1.4, layout.itemSize / 76))}
                  fontStyle="bold"
                  fill={palette.ink}
                  width={layout.itemSize - 8}
                  height={layout.itemSize}
                  x={4}
                  align="center"
                  verticalAlign="middle"
                  wrap="word"
                  listening={false}
                />
              )}

              {/* Nhãn đáp án đúng nếu đặt sai: thanh đặc phủ kín phần chữ của vật, cho xuống 2 dòng để đọc được cả tên rổ */}
              {isMisplaced && targetCorrectZone && (
                <Group y={layout.itemSize - Math.round(layout.itemSize * 0.44)}>
                  <Rect
                    width={layout.itemSize}
                    height={Math.round(layout.itemSize * 0.44)}
                    cornerRadius={[0, 0, Math.round(14 * Math.min(1.4, layout.itemSize / 76)), Math.round(14 * Math.min(1.4, layout.itemSize / 76))]}
                    fill={palette.surface}
                    stroke={palette.wrongLine}
                    strokeWidth={1}
                    listening={false}
                  />
                  <Text
                    text={viText.player.dragDrop.correctZoneLabel(targetCorrectZone.label)}
                    fontSize={Math.round(12 * Math.min(1.4, layout.itemSize / 76))}
                    fontStyle="bold"
                    fill={palette.ink}
                    x={4}
                    width={layout.itemSize - 8}
                    height={Math.round(layout.itemSize * 0.44)}
                    align="center"
                    verticalAlign="middle"
                    wrap="word"
                    ellipsis
                    listening={false}
                  />
                </Group>
              )}
            </Group>
          )
        })}

        {/* Nút «Xong rồi!» */}
        {!state.locked && mode !== 'review' && (
          <ConfirmButton
            y={layout.confirmY}
            height={layout.confirmHeight}
            width={layout.confirmWidth}
            enabled={canSubmit(state.placements, items.length) && !state.submitting && !disabled}
            onPress={handleSubmit}
          />
        )}

        {/* Thông báo lỗi khi không gửi được bài */}
        {state.submitFailed && !state.result && (
          <Text
            text={viText.player.dragDrop.submitFailed}
            fontSize={18}
            fill={palette.accent}
            x={20}
            y={layout.confirmY + layout.confirmHeight + 8}
            width={layout.width - 40}
            align="center"
            listening={false}
          />
        )}

        {/* Phản hồi sau khi chấm (ở mode play/preview khi sai, hoặc ở review) */}
        {state.result && (
          <Text
            text={
              state.result.isCorrect
                ? viText.player.dragDrop.allCorrect
                : viText.player.dragDrop.tryAgain
            }
            fontSize={20}
            fontStyle="bold"
            fill={state.result.isCorrect ? palette.primary : palette.accent}
            x={20}
            y={layout.confirmY + 16}
            width={layout.width - 40}
            align="center"
            listening={false}
          />
        )}
      </Layer>
    </ResponsiveStage>
    </>
  )
}
