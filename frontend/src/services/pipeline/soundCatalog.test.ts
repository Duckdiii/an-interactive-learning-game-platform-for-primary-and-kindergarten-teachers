import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { MUSIC_BY_BACKGROUND, SOUND_ENTRIES, feedbackSound, soundEntries, soundPath } from './soundCatalog'

// Đường dẫn đặt trong biến: Vite biến `new URL('chuỗi tĩnh', import.meta.url)` thành URL web và fileURLToPath sẽ từ chối.
const fromHere = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
const SRC = fromHere('../../')
const PUBLIC = fromHere('../../../public/')

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) return sourceFiles(full)
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [full] : []
  })
}

describe('soundCatalog', () => {
  it('mọi đường dẫn trỏ tới file có thật trong public/', () => {
    const absent = SOUND_ENTRIES.filter((e) => !fs.existsSync(path.join(PUBLIC, e.path))).map((e) => `${e.role}:${e.key} -> ${e.path}`)
    expect(absent).toEqual([])
  })

  it('khóa không trùng trong cùng role và không còn khoảng trắng thừa', () => {
    const seen = new Set<string>()
    for (const e of SOUND_ENTRIES) {
      const id = `${e.role}:${e.key}`
      expect(seen.has(id), id).toBe(false)
      seen.add(id)
      expect(e.key).toBe(e.key.trim())
      expect(e.path.startsWith('/')).toBe(true)
    }
  })

  it('nhạc nền theo nền đều trỏ tới nhạc có trong danh mục', () => {
    for (const [background, musicId] of Object.entries(MUSIC_BY_BACKGROUND)) expect(soundPath('music', musicId), background).not.toBeNull()
  })

  it('vật không có tiếng thì null, khóa sai cho âm phản hồi thì ném lỗi', () => {
    expect(soundPath('object-sound', 'jungle.crocodile')).toBeNull()
    expect(soundPath('object-sound', undefined)).toBeNull()
    expect(() => feedbackSound('khong-co')).toThrow(/soundCatalog/)
    expect(soundEntries('object-sound').length).toBeGreaterThanOrEqual(32)
  })

  it('code chạy thật không viết cứng đường dẫn âm thanh ngoài danh mục', () => {
    const offenders = sourceFiles(SRC)
      // audioSource.ts giữ tiền tố hệ thống (/sounds/, /assets/) để biết đường nào đổi sang kho; đó không phải đường dẫn một tiếng.
      .filter((f) => !f.endsWith('soundCatalog.ts') && !f.endsWith('audioSource.ts'))
      .filter((f) => /['"`]\/(sounds\/|assets\/(sfx|music)\/)/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(SRC, f))
    expect(offenders).toEqual([])
  })
})
