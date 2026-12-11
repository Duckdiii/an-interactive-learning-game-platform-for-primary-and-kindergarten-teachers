import { seedClozeChoices, seedClozeScene, type SeedClozeMedia } from '../utils/seedToFruit'
import { uploadMedia } from './mediaService'

export async function uploadSeedClozeMedia(
  signal: AbortSignal,
  media: SeedClozeMedia = { sceneImageUrl: seedClozeScene, optionImages: seedClozeChoices },
): Promise<SeedClozeMedia> {
  const upload = async (url: string) => {
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error('Không tải được ảnh mẫu')
    const blob = await response.blob()
    if (blob.type !== 'image/png') throw new Error('Ảnh mẫu không đúng định dạng')
    const file = new File([blob], url.split('/').at(-1)!, { type: blob.type })
    const { mediaUrl } = await uploadMedia(file, 'image', { signal })
    if (!mediaUrl.startsWith('https://')) throw new Error('Ảnh đã tải lên cần URL HTTPS để dùng trong Điền hình')
    return mediaUrl
  }

  const sceneImageUrl = await upload(media.sceneImageUrl)
  const optionImages: SeedClozeMedia['optionImages'] = []
  for (const { imageUrl, visualPrompt } of media.optionImages) {
    optionImages.push({ visualPrompt, imageUrl: await upload(imageUrl) })
  }
  return { sceneImageUrl, optionImages }
}
