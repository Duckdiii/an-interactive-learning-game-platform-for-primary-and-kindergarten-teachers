import { useContext } from 'react'
import { Image as KonvaImage, Rect } from 'react-konva'
import useImage from 'use-image'
import { useTheme } from '../../player/theme/useTheme'
import { ExternalSceneryContext } from './externalSceneryContext'
import { STAGE_WIDTH } from './mediaLayout'
import { useGamePalette } from './useGamePalette'

/** Nền thế giới game theo theme (ảnh phủ kín sân khấu) (không vẽ mây trôi: mây mờ xuyên qua bảng câu hỏi trông như vệt bẩn). Dùng chung cho các renderer. */
export default function SceneBackground({ height }: { height: number }) {
  const theme = useTheme()
  const externalScenery = useContext(ExternalSceneryContext)
  const [image] = useImage(externalScenery ? '' : (theme.bgUrl ?? ''))
  const cover = image ? Math.max(STAGE_WIDTH / image.width, height / image.height) : 1
  return (
    <>
      {!externalScenery && image ? (
        <KonvaImage
          image={image}
          width={image.width * cover}
          height={image.height * cover}
          x={(STAGE_WIDTH - image.width * cover) / 2}
          y={(height - image.height * cover) / 2}
          listening={false}
        />
      ) : null}
    </>
  )
}

/** Bảng trắng mờ sau câu hỏi để chữ luôn đọc rõ trên nền cảnh. */
export function QuestionPanel({ y, height }: { y: number; height: number }) {
  const palette = useGamePalette()
  return <Rect x={24} y={y - 8} width={STAGE_WIDTH - 48} height={height + 16} cornerRadius={20} fill={palette.surface} opacity={0.92} listening={false} />
}
