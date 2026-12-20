#!/usr/bin/env node
// SAO CHÉP tài nguyên soft-cartoon sang bố cục mới của asset-manifest.json (path), giữ nguyên bản cũ (legacyPath): không xóa, không ghi đè.
// Đường dẫn mới đã có trên kho thì bỏ qua (kể cả khi nội dung khác, in ra để người xem), nên chạy lại bao nhiêu lần cũng an toàn.
//   node --env-file=backend/.env.staging scripts/assets/copy-soft-cartoon-layout.mjs <thư mục GameAssets> [--apply]
// Không có --apply thì chỉ đếm (dry-run). Cần SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ASSET_STORAGE_PUBLIC_URL (xem upload-store-assets.mjs).
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkStoreTarget, openPublicBucket } from './upload-store-assets.mjs'
import { STORE_PREFIX } from './build-asset-manifest.mjs'

const TYPES = { png: 'image/png', svg: 'image/svg+xml' }

/** Các cặp {from, to} cần sao chép: mọi path/thumb mới khác bản cũ. */
export function copyPlan(manifest) {
  const pairs = []
  for (const a of manifest.assets) {
    if (a.path !== a.legacyPath) pairs.push({ from: a.legacyPath, to: a.path })
    if (a.thumb && a.thumb !== a.legacyThumb) pairs.push({ from: a.legacyThumb, to: a.thumb })
  }
  for (const p of manifest.pending ?? []) pairs.push({ from: p.legacyPath, to: p.path })
  const targets = new Set()
  for (const p of pairs) {
    if (targets.has(p.to)) throw new Error(`Hai tệp cùng đường dẫn mới: ${p.to}`)
    targets.add(p.to)
  }
  return pairs
}

async function main() {
  const args = process.argv.slice(2)
  const apply = args.includes('--apply')
  const [masterDir] = args.filter((a) => !a.startsWith('--'))
  if (!masterDir) throw new Error('Thiếu thư mục GameAssets')
  checkStoreTarget(process.env)
  const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../../backend/src/main/resources/assets/asset-manifest.json', import.meta.url)), 'utf8'))
  const pairs = copyPlan(manifest)
  const publicBase = process.env.ASSET_STORAGE_PUBLIC_URL.trim().replace(/\/+$/, '')
  const store = apply ? await openPublicBucket(process.env) : null
  const stat = { copied: 0, existed: 0, failed: 0, bytes: 0 }
  const existed = []
  let next = 0
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < pairs.length) {
      const { from, to } = pairs[next++]
      try {
        const head = await fetch(`${publicBase}/${to}`, { method: 'HEAD' })
        if (head.ok) { stat.existed++; existed.push(to); continue }
        if (head.status !== 404 && head.status !== 400) throw new Error(`HEAD ${to} trả ${head.status}`)
        const source = join(masterDir, 'processed', from.slice(STORE_PREFIX.length))
        stat.bytes += statSync(source).size
        if (apply) {
          const data = readFileSync(source)
          await store.upload(to, data, TYPES[to.split('.').pop()])
        }
        stat.copied++
      } catch (e) {
        stat.failed++
        console.error(`LỖI ${to}: ${e.message}`)
      }
    }
  }))
  console.log(`${apply ? 'Đã sao chép' : 'Sẽ sao chép (dry-run)'} ${stat.copied}, đã có sẵn bỏ qua ${stat.existed}, lỗi ${stat.failed}, tổng ${pairs.length}; dung lượng thêm ${(stat.bytes / 1048576).toFixed(0)} MB.`)
  if (existed.length) console.log('Đã có sẵn:', existed.slice(0, 10).join(', '), existed.length > 10 ? '...' : '')
  if (stat.failed) process.exitCode = 1
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
