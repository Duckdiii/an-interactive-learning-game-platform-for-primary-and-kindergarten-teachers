const MAX_FILE_BYTES = 5 * 1024 * 1024
const AVATAR_SIZE = 224
export const AVATAR_FILE_TYPES = 'image/jpeg,image/png,image/webp'

export async function prepareTeacherAvatar(file: File): Promise<string> {
  if (!AVATAR_FILE_TYPES.split(',').includes(file.type) || file.size > MAX_FILE_BYTES) {
    throw new Error('Chọn ảnh JPG, PNG hoặc WebP dung lượng tối đa 5 MB.')
  }

  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Không đọc được ảnh này. Hãy chọn một ảnh khác.')
  })
  try {
    const canvas = document.createElement('canvas')
    canvas.width = AVATAR_SIZE
    canvas.height = AVATAR_SIZE
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Chưa xử lý được ảnh đại diện trên trình duyệt này.')
    const side = Math.min(image.width, image.height)
    context.fillStyle = '#fff'
    context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side,
      0, 0, AVATAR_SIZE, AVATAR_SIZE)
    const avatar = canvas.toDataURL('image/jpeg', 0.75)
    if (!avatar.startsWith('data:image/jpeg;base64,') || avatar.length > 65_536) {
      throw new Error('Chưa thu nhỏ được ảnh đại diện. Hãy chọn một ảnh khác.')
    }
    return avatar
  } finally {
    image.close()
  }
}
