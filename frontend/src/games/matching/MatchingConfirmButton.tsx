import { Group, Rect } from 'react-konva'
import Text from '../common/CanvasText'
import { STAGE_WIDTH } from '../common/mediaLayout'
import { useGamePalette } from '../common/useGamePalette'
import { CONFIRM_BUTTON_HEIGHT, CONFIRM_BUTTON_WIDTH } from './matchingLayout'

interface MatchingConfirmButtonProps {
  y: number
  label: string
  /** Tắt khi chưa nối đủ cặp hoặc đang chấm: vẫn hiện để trẻ biết còn bước cuối, nhưng không bấm được. */
  enabled: boolean
  onPress: () => void
}

/** Nút «Xong rồi!» lớn (96px) nộp bài sau khi nối đủ mọi cặp. Màu xanh dương: xanh lá dành cho «đúng». */
export default function MatchingConfirmButton({ y, label, enabled, onPress }: MatchingConfirmButtonProps) {
  const palette = useGamePalette()
  const press = enabled ? onPress : undefined
  return (
    <Group x={(STAGE_WIDTH - CONFIRM_BUTTON_WIDTH) / 2} y={y} onClick={press} onTap={press}>
      <Rect
        width={CONFIRM_BUTTON_WIDTH}
        height={CONFIRM_BUTTON_HEIGHT}
        cornerRadius={20}
        fill={enabled ? palette.primary : palette.disabledFill}
        stroke={enabled ? palette.primaryStrong : palette.disabledStroke}
        strokeWidth={3}
      />
      <Text
        text={label}
        fontSize={32}
        fontStyle="bold"
        fill={enabled ? palette.primaryInk : palette.disabledInk}
        width={CONFIRM_BUTTON_WIDTH}
        height={CONFIRM_BUTTON_HEIGHT}
        align="center"
        verticalAlign="middle"
        listening={false}
      />
    </Group>
  )
}
