#!/usr/bin/env node
// Tải âm thanh/nhạc lên bucket kho hình (Supabase Storage) dưới tiền tố audio/.
//   node --env-file=backend/.env.<môi trường> scripts/assets/upload-audio.mjs [--library <thư mục gốc>] [--dry-run]
// 1) Luôn tải âm thanh game đang phát: mọi tệp âm thanh trong frontend/public/assets và frontend/public/sounds, đường dẫn trên kho là
//    audio/<đường dẫn dưới frontend/public> (ví dụ /sounds/correct.wav -> audio/sounds/correct.wav); frontend ghép đúng đường dẫn này
//    (frontend/src/services/pipeline/audioSource.ts).
// 2) --library <thư mục gốc>: tải thêm thư viện audio/ của kho tài nguyên gốc (bản lưu trữ, chưa game nào dùng) vào audio/library/...,
//    đổi tên đoạn đường dẫn không an toàn như upload-all-graphics.mjs.
// Cần SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ASSET_STORAGE_PUBLIC_URL (khớp bucket), bucket công khai tạo sẵn. Tải đè nên chạy lại được.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { planStoragePaths } from './upload-all-graphics.mjs'
import { checkStoreTarget, openPublicBucket } from './upload-store-assets.mjs'

const CONTENT_TYPES = { mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' }
const AUDIO = /\.(mp3|ogg|wav)$/i
const PARALLEL = 8
const PUBLIC_DIRS = ['assets', 'sounds']

export function audioContentType(path) {
  const type = CONTENT_TYPES[path.split('.').pop().toLowerCase()]
  if (!type) throw new Error(`Không hỗ trợ loại tệp âm thanh: ${path}`)
  return type
}

function listAudio(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    if (e.isDirectory()) return listAudio(join(dir, e.name), rel)
    return e.isFile() && AUDIO.test(e.name) ? [rel] : []
  })
}

/** Âm thanh game đang phát: [{ file (tuyệt đối), storagePath }] theo đường dẫn dưới frontend/public. */
export function runtimeAudio(publicDir) {
  return PUBLIC_DIRS.flatMap((d) => listAudio(join(publicDir, d), d).map((rel) => ({ file: join(publicDir, rel), storagePath: `audio/${rel}` })))
}

/** Thư viện audio/ của kho gốc: tên không an toàn được đổi, trùng thì thêm -2, -3… (như upload-all-graphics.mjs). */
export function libraryAudio(masterDir) {
  const rels = listAudio(join(masterDir, 'audio'), 'audio')
  return [...planStoragePaths(rels)].map(([rel, safe]) => ({ file: join(masterDir, rel), storagePath: `audio/library/${safe.replace(/^audio\//, '')}` }))
}

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const libIdx = args.indexOf('--library')
  const masterDir = libIdx >= 0 ? args[libIdx + 1] : null
  if (libIdx >= 0 && (!masterDir || masterDir.startsWith('--'))) throw new Error('--library cần đường dẫn thư mục tài nguyên gốc')
  checkStoreTarget(process.env)
  const publicDir = fileURLToPath(new URL('../../frontend/public', import.meta.url))
  const items = [...runtimeAudio(publicDir), ...(masterDir ? libraryAudio(masterDir) : [])]
  const seen = new Set()
  for (const i of items) {
    if (seen.has(i.storagePath)) throw new Error(`Trùng đường dẫn trên kho: ${i.storagePath}`)
    seen.add(i.storagePath)
  }
  console.log(`${items.length} tệp âm thanh${masterDir ? ' (gồm thư viện)' : ''}.`)
  if (dryRun) return console.log('Không tải (--dry-run).')

  const store = await openPublicBucket(process.env)
  let next = 0, done = 0
  const failed = []
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < items.length) {
      const i = items[next++]
      try {
        await store.upload(i.storagePath, readFileSync(i.file), audioContentType(i.storagePath))
      } catch (e) {
        failed.push(`${i.storagePath}: ${e.message}`)
      }
      if (++done % 200 === 0) console.log(`  ${done}/${items.length}`)
    }
  }))
  console.log(`Đã tải ${items.length - failed.length}, lỗi ${failed.length}.`)
  failed.forEach((f) => console.error(f))
  if (failed.length) process.exitCode = 1
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
