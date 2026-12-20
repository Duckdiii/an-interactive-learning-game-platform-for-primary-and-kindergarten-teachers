#!/usr/bin/env node
// Xóa thư mục cũ graphics/cartoon/soft-cartoon/ SAU KHI mọi tệp đã có bản sao ở bố cục hiện hành của asset-manifest.json.
//   node --env-file=backend/.env.staging scripts/assets/delete-soft-cartoon-legacy.mjs [--apply]
// Không có --apply thì chỉ liệt kê (dry-run). Chốt chặn: chỉ xóa tệp (a) nằm trong danh sách bản cũ/bản trung gian mà manifest biết
// và (b) có bản sao ở đường dẫn hiện hành trả HTTP 200 NGAY LÚC XÓA. Tệp nào khác thì giữ lại và báo. Không bao giờ xóa ngoài tiền tố này.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkStoreTarget } from './upload-store-assets.mjs'
import { STORE_PREFIX } from './build-asset-manifest.mjs'

const baseName = (p) => p.slice(p.lastIndexOf('/') + 1)

/** @return Map<đường dẫn cũ, đường dẫn hiện hành chứa bản sao> cho mọi tệp mà manifest biết (bản cũ, bản trung gian, manifest cũ). */
export function deletable(manifest) {
  const map = new Map()
  const add = (old, now) => { if (old.startsWith(STORE_PREFIX) && old !== now) map.set(old, now) }
  for (const a of manifest.assets) {
    const name = baseName(a.legacyPath)
    add(a.legacyPath, a.path)
    if (a.thumb) add(a.legacyThumb, a.thumb)
    // Bố cục trung gian đã từng tải lên (thư mục theo vai trò trong soft-cartoon/): cùng nội dung với bản hiện hành.
    const middle = { 'learning-set': `learning-sets/${a.batch}/${name}`, scene: `scenes/${name}`, mascot: `mascots/${name}`, reward: `rewards/${name}`,
      ui: a.pack === 'components' ? `ui/components/${name}` : `ui/${name}` }[a.role]
    if (middle) add(STORE_PREFIX + middle, a.path)
    if (a.thumb) add(`${STORE_PREFIX}ui/thumb/${name}`, a.thumb)
  }
  for (const p of manifest.pending ?? []) add(p.legacyPath, p.path)
  add(`${STORE_PREFIX}manifest.json`, 'graphics/manifests/soft-cartoon.json')
  return map
}

async function main() {
  const apply = process.argv.includes('--apply')
  checkStoreTarget(process.env)
  const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../../backend/src/main/resources/assets/asset-manifest.json', import.meta.url)), 'utf8'))
  const known = deletable(manifest)
  const base = process.env.SUPABASE_URL.trim().replace(/\/+$/, '')
  const bucket = process.env.ASSET_STORAGE_BUCKET?.trim() || 'game-assets'
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY.trim()
  const h = { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json' }
  const publicBase = process.env.ASSET_STORAGE_PUBLIC_URL.trim().replace(/\/+$/, '')

  const present = []
  const walk = async (prefix) => {
    for (let offset = 0; ; offset += 1000) {
      const items = await (await fetch(`${base}/storage/v1/object/list/${bucket}`, { method: 'POST', headers: h, body: JSON.stringify({ prefix, limit: 1000, offset }) })).json()
      if (!Array.isArray(items)) throw new Error(JSON.stringify(items).slice(0, 200))
      for (const it of items) { if (it.id === null) await walk(`${prefix}/${it.name}`); else present.push(`${prefix}/${it.name}`) }
      if (items.length < 1000) break
    }
  }
  await walk(STORE_PREFIX.replace(/\/$/, ''))

  const unknown = present.filter((p) => !known.has(p))
  const toDelete = []
  const noCopy = []
  let next = 0
  const candidates = present.filter((p) => known.has(p))
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (next < candidates.length) {
      const old = candidates[next++]
      const head = await fetch(`${publicBase}/${known.get(old)}`, { method: 'HEAD' })
      ;(head.ok ? toDelete : noCopy).push(old)
    }
  }))
  console.log(`Trong ${STORE_PREFIX}: ${present.length} tệp; xóa được ${toDelete.length}; giữ vì chưa có bản sao ${noCopy.length}; giữ vì manifest không biết ${unknown.length}.`)
  if (noCopy.length) console.log('Chưa có bản sao:', noCopy.slice(0, 10).join(', '))
  if (unknown.length) console.log('Manifest không biết:', unknown.slice(0, 10).join(', '))
  if (!apply) return console.log('Dry-run, chưa xóa gì.')
  for (let i = 0; i < toDelete.length; i += 100) {
    const batch = toDelete.slice(i, i + 100)
    if (batch.some((p) => !p.startsWith(STORE_PREFIX))) throw new Error('Đường dẫn ngoài tiền tố, dừng')
    const res = await fetch(`${base}/storage/v1/object/${bucket}`, { method: 'DELETE', headers: h, body: JSON.stringify({ prefixes: batch }) })
    if (!res.ok) throw new Error(`Xóa lỗi HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  }
  console.log(`Đã xóa ${toDelete.length} tệp.`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
