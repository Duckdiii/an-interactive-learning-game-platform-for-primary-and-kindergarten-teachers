import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { KNOWN_ASSET_IDS, OBJECT_SOUND_IDS, assetUrl, musicIdFor, objectSoundUrl, facesLeft } from './cpfAssets'

// Id có trong danh mục nhưng cố ý chưa có hình (đặc tả CPF mục 5): runtime vẽ hình thay thế có nhãn.
// Thêm hình cho id nào thì bỏ id đó khỏi danh sách này.
// music.none: giáo viên chọn "không nhạc".
const IDS_WITHOUT_FILE: string[] = ['music.none']

function readFromRepo(relative: string): string {
  // Đường dẫn đặt trong biến: Vite biến `new URL('chuỗi tĩnh', import.meta.url)` thành URL web và fileURLToPath sẽ từ chối.
  return fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')
}

const catalogIds: string[] = JSON.parse(readFromRepo('../../../../backend/src/main/resources/cpf/asset-catalog.json')).assets.map(
  (a: { id: string }) => a.id,
)

describe('cpfAssets: khớp danh mục asset CPF của backend', () => {
  it('mọi id trong danh mục (trừ id cố ý chưa có hình) đều có file', () => {
    const missing = catalogIds.filter((id) => !IDS_WITHOUT_FILE.includes(id) && assetUrl(id) === null)
    expect(missing).toEqual([])
  })

  it('không ánh xạ id nằm ngoài danh mục (Lớp 2 sẽ từ chối id đó nên ánh xạ là thừa)', () => {
    expect(KNOWN_ASSET_IDS.filter((id) => !catalogIds.includes(id))).toEqual([])
  })

  it('danh sách id cố ý chưa có hình không lỗi thời', () => {
    for (const id of IDS_WITHOUT_FILE) {
      expect(catalogIds).toContain(id)
      expect(assetUrl(id)).toBeNull()
    }
  })

  it('mọi nền trong danh mục đều có nhạc mặc định có file; musicId của game được ưu tiên', () => {
    const backgrounds = catalogIds.filter((id) => id.startsWith('bg.'))
    expect(backgrounds.length).toBeGreaterThan(0)
    for (const backgroundId of backgrounds) expect(assetUrl(musicIdFor({ backgroundId })), backgroundId).toBeTruthy()
    expect(musicIdFor({ backgroundId: 'bg.farm', musicId: 'music.energetic' })).toBe('music.energetic')
  })

  it('mọi đường dẫn trỏ tới file có thật trong public/', () => {
    const absent = KNOWN_ASSET_IDS.filter((id) => {
      const url = assetUrl(id)
      if (url === null) return true
      const relative = '../../../public' + url
      return !fs.existsSync(fileURLToPath(new URL(relative, import.meta.url)))
    })
    expect(absent).toEqual([])
  })

  it('tiếng vật thật chỉ gắn với id trong danh mục và trỏ tới file có thật; vật không có tiếng thì null', () => {
    expect(OBJECT_SOUND_IDS.filter((id) => !catalogIds.includes(id))).toEqual([])
    const absent = OBJECT_SOUND_IDS.filter((id) => {
      const relative = '../../../public' + objectSoundUrl(id)
      return !fs.existsSync(fileURLToPath(new URL(relative, import.meta.url)))
    })
    expect(absent).toEqual([])
    expect(objectSoundUrl('jungle.crocodile')).toBeNull()
    expect(objectSoundUrl(undefined)).toBeNull()
  })
})

describe('facesLeft', () => {
  it('hình vẽ quay mặt sang trái cần lật khi chạy đua sang phải; hình quay phải hoặc nhìn thẳng thì giữ', () => {
    for (const id of ['object.car', 'vehicle.bus', 'vehicle.train', 'farm.horse', 'animal.snail', 'vehicle.ship', 'sea.turtle']) expect(facesLeft(id)).toBe(true)
    for (const id of ['animal.fish', 'animal.bird', 'space.rocket', 'animal.rabbit', 'vehicle.airplane']) expect(facesLeft(id)).toBe(false)
  })
})
