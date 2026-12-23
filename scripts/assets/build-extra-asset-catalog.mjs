#!/usr/bin/env node
// Sinh backend/src/main/resources/assets/game-asset-extra-catalog.json: hình trên kho Supabase Storage KHÔNG phải minh họa cho một từ
// (nền, linh vật, giao diện, thưởng, ô ghép, quân cờ, cờ, hiệu ứng, nhân vật thô, hình riêng của dự án). Mỗi mục có "role".
//   node scripts/assets/build-extra-asset-catalog.mjs <thư mục tài nguyên gốc> [tệp liệt kê đường dẫn trên kho]
// Nguồn: asset-manifest.json (role scene, mascot, reward, ui, có nhãn tiếng Việt), index.csv (nhãn, giấy phép) và storage-paths.csv
// (đường dẫn an toàn trên kho, chỉ lấy tệp đã tải lên) của thư mục tài nguyên gốc.
// Backend nạp tệp này sau ba danh mục kia nhưng KHÔNG đưa vào prompt, bộ chọn hình theo nhãn hay đồ thị khái niệm (GameAssetCatalog).
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseIndex, splitKeywords } from './build-store-asset-catalog.mjs'

const MAX_ID = 60
// Hình soft-cartoon không có trong index.csv: cùng bộ AI-generated (ChatGPT) với manifest, giấy phép đã được duyệt.
const SOFT_CARTOON_LICENSE = 'AI-generated (ChatGPT) - reviewed'
const IMAGE_EXT = /\.(svg|png)$/i
// Tệp xem trước/mẫu/bảng ghép của gói: vẫn giữ (không bỏ hình nào) nhưng đặt role riêng.
const NOT_AN_ASSET = /^(preview|sample|overview|colormap|spritesheet)\b/i
const MANIFEST_ROLES = new Set(['scene', 'mascot', 'reward', 'ui'])
// Thư mục hình minh họa theo vật: hình đã có nhãn là biến thể phong cách khác của một vật đã vào danh mục chính (role variant),
// hình chưa có nhãn là mảnh thô của gói Kenney (role raw: cá, hành tinh, vật dụng...). Cả hai không vào prompt AI.
const ILLUSTRATION_FOLDERS = new Set(['objects', 'animals', 'food', 'space', 'plants', 'people', 'school', 'weather', 'clothes', 'body', 'furniture', 'music', 'nature', 'numbers', 'vehicles'])
const FOLDER_ROLE = {
  tilesets: 'tileset', 'board-games': 'board-game', scenes: 'scene', backgrounds: 'background', flags: 'flag',
  ui: 'ui', effects: 'effect', characters: 'character', '_project-assets': 'project',
}

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
export const slug = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const stemOf = (path) => path.split('/').pop().replace(/\.[^.]+$/, '')
const humanize = (stem) => stem.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim()

/** id ổn định theo đường dẫn: vai trò + tên tệp rút gọn + 6 ký tự băm của đường dẫn (tên tệp lặp lại giữa các gói). */
export function extraId(role, storagePath) {
  const hash = createHash('sha1').update(storagePath).digest('hex').slice(0, 6)
  const head = `x-${role}-`
  const room = MAX_ID - head.length - 1 - hash.length
  return `${head}${slug(stemOf(storagePath)).slice(0, room).replace(/-+$/, '') || 'img'}-${hash}`
}

/** Tên nước (tiếng Việt) theo mã ISO 2 chữ cái, hoặc null khi không phải mã nước. */
export function regionName(code, displayNames = new Intl.DisplayNames(['vi'], { type: 'region' })) {
  if (!/^[A-Za-z]{2}$/.test(code)) return null
  try {
    const name = displayNames.of(code.toUpperCase())
    return name && name.toUpperCase() !== code.toUpperCase() ? name : null
  } catch { return null }
}

/**
 * @param manifestItems mục của asset-manifest.json (chỉ lấy role scene, mascot, reward, ui)
 * @param storageRows hàng của storage-paths.csv: { path, storage_path, status }
 * @param indexByPath index.csv theo đường dẫn gốc: path -> { label_vi, keywords, family, license }
 * @param known đường dẫn đã có trong danh mục khác hoặc manifest (không thêm lần nữa)
 * @param bucketPaths đường dẫn thật trên kho (liệt kê từ bucket): hình có trên kho mà storage-paths.csv không có vẫn được thêm
 */
export function toExtraCatalog(manifestItems, storageRows, indexByPath, known, names, bucketPaths = []) {
  const entries = []
  const seenPaths = new Set(known)
  const seenIds = new Set()
  const report = { fromManifest: 0, byRole: {}, skippedKnown: 0 }
  const add = (entry) => {
    if (seenIds.has(entry.id)) throw new Error(`id trùng: ${entry.id}`)
    seenIds.add(entry.id); seenPaths.add(entry.path)
    entries.push(entry); report.byRole[entry.role] = (report.byRole[entry.role] ?? 0) + 1
  }

  for (const a of manifestItems) {
    if (!MANIFEST_ROLES.has(a.role)) continue
    const { keywords, exactKeywords } = splitKeywords(a.keywords.join(';'))
    add({ id: a.id, label: a.label, path: a.path, role: a.role, family: 'soft-cartoon', keywords, exactKeywords,
      license: a.license?.replace(' - review pending', ' - reviewed') ?? '' })
    report.fromManifest++
  }

  const listed = new Set(storageRows.map((r) => r.storage_path))
  const fromBucket = bucketPaths.filter((p) => !listed.has(p)).map((p) => ({ path: p, storage_path: p, status: 'uploaded' }))
  const rows = [...storageRows, ...fromBucket].filter((r) => r.status === 'uploaded').sort((a, b) => (a.storage_path < b.storage_path ? -1 : 1))
  for (const r of rows) {
    const parts = r.storage_path.split('/')
    const inCartoon = parts[0] === 'graphics' && parts[1] === 'cartoon'
    const meta = indexByPath.get(r.path) ?? {}
    const stem0 = stemOf(r.storage_path)
    const role = NOT_AN_ASSET.test(stem0) ? (inCartoon ? 'preview' : undefined) : !inCartoon ? undefined : ILLUSTRATION_FOLDERS.has(parts[2]) ? (meta.label_vi ? 'variant' : 'raw') : FOLDER_ROLE[parts[2]]
    if (!role || !IMAGE_EXT.test(r.storage_path)) continue
    if (seenPaths.has(r.storage_path) || seenPaths.has(r.path)) { report.skippedKnown++; continue }
    const stem = stemOf(r.storage_path)
    let label = meta.label_vi || humanize(stem.replace(/^soft-cartoon-/, '').replace(/-\d{2,4}$/, ''))
    // Tên tệp chỉ là số (lớp của gói) thì thêm tên gói để nhãn còn nghĩa.
    const pack = parts.indexOf('_packs') >= 0 ? humanize(parts[parts.indexOf('_packs') + 1].replace(/^kenney-/, 'Kenney ')) : humanize(parts[2])
    if (!meta.label_vi && (/^\d+$/.test(stem) || role === 'raw' || role === 'preview')) label = `${pack} ${humanize(stem)}`
    if (role === 'flag' && !meta.label_vi) { const n = regionName(stem, names); if (n) label = `Cờ ${n}` }
    const { keywords, exactKeywords } = splitKeywords(meta.keywords ?? '')
    add({ id: extraId(role, r.storage_path), label, path: r.storage_path, role, family: meta.family || 'custom', keywords, exactKeywords,
      license: meta.license ?? (parts[2] === '_project-assets' ? 'Tự vẽ cho dự án' : stem.startsWith('soft-cartoon-') ? SOFT_CARTOON_LICENSE : '') })
  }
  return { entries, report }
}

export function formatExtraCatalog(entries) {
  const description = 'Danh mục hình phụ trên kho Supabase Storage (bucket game-assets): nền, linh vật, giao diện, thưởng, ô ghép, quân cờ, cờ, hiệu ứng... '
    + 'SINH TỰ ĐỘNG bằng `node scripts/assets/build-extra-asset-catalog.mjs <thư mục tài nguyên gốc>`; không sửa tay. Mỗi mục có "role". '
    + 'Backend nạp tra cứu theo id/role nhưng không đưa vào prompt, bộ chọn hình theo nhãn hay đồ thị khái niệm. url = ASSET_STORAGE_PUBLIC_URL + "/" + path.'
  return `{\n  "description": ${JSON.stringify(description)},\n  "assets": [\n${entries.map((a) => `    ${JSON.stringify(a)}`).join(',\n')}\n  ]\n}\n`
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = process.argv[2]
  if (!root) { console.error('Cần đường dẫn thư mục tài nguyên gốc (có index.csv và storage-paths.csv).'); process.exit(1) }
  const res = fileURLToPath(new URL('../../backend/src/main/resources/assets/', import.meta.url))
  const read = (f) => JSON.parse(readFileSync(res + f, 'utf8'))
  const manifest = read('asset-manifest.json')
  const known = new Set()
  for (const f of ['game-asset-store-catalog.json', 'game-asset-soft-cartoon-catalog.json']) for (const a of read(f).assets) known.add(a.path)
  for (const a of manifest.assets) { known.add(a.path); if (a.legacyPath) known.add(a.legacyPath) }
  const indexByPath = new Map(parseIndex(readFileSync(join(root, 'index.csv'), 'utf8')).map((r) => [r.path, r]))
  const storageRows = parseIndex(readFileSync(join(root, 'storage-paths.csv'), 'utf8'))
  const bucketPaths = process.argv[3] ? readFileSync(process.argv[3], 'utf8').split('\n').filter(Boolean) : []
  const { entries, report } = toExtraCatalog(manifest.assets, storageRows, indexByPath, known, undefined, bucketPaths)
  writeFileSync(res + 'game-asset-extra-catalog.json', formatExtraCatalog(entries))
  console.log(`Đã ghi game-asset-extra-catalog.json (${entries.length} hình; ${report.fromManifest} từ manifest).`)
  console.log(`theo vai trò: ${JSON.stringify(report.byRole)}; đã có ở danh mục khác: ${report.skippedKnown}`)
}
