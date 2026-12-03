import type { ComponentProps } from 'react'
import { Text } from 'react-konva'
import { useCanvasFont } from './useCanvasFont'

/**
 * `Text` của Konva dùng font tròn của app thay cho Arial mặc định. Renderer import `CanvasText as Text` nên JSX
 * giữ nguyên; node nào truyền `fontFamily` riêng thì vẫn dùng font đó. Chữ đo bằng `measureWrappedTextHeight`
 * phải truyền cùng `useCanvasFont()` để số dòng khớp với chữ vẽ ra.
 */
export default function CanvasText(props: ComponentProps<typeof Text>) {
  const font = useCanvasFont()
  return <Text fontFamily={font} {...props} />
}
