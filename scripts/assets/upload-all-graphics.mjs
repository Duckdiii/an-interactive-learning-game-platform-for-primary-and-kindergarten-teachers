#!/usr/bin/env node
// Tải mọi hình (svg, png) trong graphics/ của thư mục tài nguyên gốc lên bucket kho hình, làm bản lưu trữ: hình chỉ vào game khi đã gắn
// nhãn và có trong game-asset-store-catalog.json (upload-store-assets.mjs).
//   node --env-file=backend/.env scripts/assets/upload-all-graphics.mjs <thư mục gốc> [--dry-run]
// Đường dẫn có khoảng trắng, dấu tiếng Việt hay ký tự lạ bị MediaUrlPolicy từ chối, nên trên kho đổi sang tên an toàn; bảng đối chiếu
// ghi ở <thư mục gốc>/storage-paths.csv (cột path, storage_path, status). Đường dẫn đã an toàn giữ nguyên, nên khớp path của danh mục.
// SVG không an toàn bị bỏ qua (không tải) và ghi lý do vào bảng. Tải đè nên chạy lại được; tệp lỗi mạng ghi "failed", chạy lại để tải nốt.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkStoreTarget, contentTypeOf, openPublicBucket, unsafeSvgReason } from './upload-store-assets.mjs'

const SAFE_PATH = /^[A-Za-z0-9._/-]+$/ // như build-store-asset-catalog.mjs
const IMAGE = /\.(svg|png)$/i
const PARALLEL = 8

/** Một đoạn đường dẫn sang dạng an toàn: bỏ dấu, ký tự khác a-z 0-9 . _ - thành "-". */
export function safeSegment(segment) {
  const out = segment.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-(?=\.[^.]+$)|-$/g, '')
  if (!out || /^\.+$/.test(out)) throw new Error(`Không đổi được tên an toàn cho "${segment}"`)
  return out
}

/**
 * Đường dẫn trên kho cho từng tệp. Đường dẫn đã an toàn giữ nguyên; tên đổi mà trùng tệp khác thì thêm -2, -3… trước đuôi
 * (xét theo thứ tự đường dẫn để chạy lại ra cùng kết quả).
 */
export function planStoragePaths(paths) {
  const sorted = [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const taken = new Set(sorted.filter((p) => SAFE_PATH.test(p)))
  const plan = new Map()
  for (const p of sorted) {
    if (SAFE_PATH.test(p)) { plan.set(p, p); continue }
    const safe = p.split('/').map(safeSegment).join('/')
    let target = safe
    for (let n = 2; taken.has(target); n++) target = safe.replace(/(\.[^./]+)?$/, `-${n}$1`)
    taken.add(target)
    plan.set(p, target)
  }
  return plan
}

function listImages(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    if (e.isDirectory()) return listImages(join(dir, e.name), rel)
    return e.isFile() && IMAGE.test(e.name) ? [rel] : []
  })
}

async function main() {
  const [masterDir] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const dryRun = process.argv.includes('--dry-run')
  if (!masterDir) throw new Error('Thiếu đường dẫn thư mục tài nguyên gốc')
  checkStoreTarget(process.env)
  const plan = planStoragePaths(listImages(join(masterDir, 'graphics'), 'graphics'))
  const rows = [...plan].map(([path, storagePath]) => {
    const reason = /\.svg$/i.test(path) ? unsafeSvgReason(readFileSync(join(masterDir, path), 'utf8')) : null
    return { path, storagePath, status: reason ? `skipped: SVG không an toàn (${reason})` : 'pending' }
  })
  const todo = rows.filter((r) => r.status === 'pending')
  const renamed = rows.filter((r) => r.path !== r.storagePath).length
  console.log(`${rows.length} hình: ${todo.length} sẽ tải, ${rows.length - todo.length} SVG bỏ qua, ${renamed} đổi tên trên kho.`)

  if (!dryRun) {
    const store = await openPublicBucket(process.env)
    let next = 0, done = 0
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      while (next < todo.length) {
        const r = todo[next++]
        try {
          await store.upload(r.storagePath, readFileSync(join(masterDir, r.path)), contentTypeOf(r.path))
          r.status = 'uploaded'
        } catch (e) {
          r.status = `failed: ${e.message.replaceAll('\n', ' ')}`
        }
        if (++done % 500 === 0) console.log(`  ${done}/${todo.length}`)
      }
    }))
  }
  const q = (v) => `"${String(v).replaceAll('"', '""')}"`
  writeFileSync(join(masterDir, 'storage-paths.csv'), '﻿path,storage_path,status\r\n'
    + rows.map((r) => [r.path, r.storagePath, dryRun && r.status === 'pending' ? 'dry-run' : r.status].map(q).join(',')).join('\r\n') + '\r\n')
  const failed = rows.filter((r) => r.status.startsWith('failed')).length
  console.log(dryRun ? 'Không tải (--dry-run); đã ghi storage-paths.csv.'
    : `Đã tải ${rows.filter((r) => r.status === 'uploaded').length}, lỗi ${failed}; bảng đối chiếu ở storage-paths.csv.`)
  if (failed) process.exitCode = 1
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
