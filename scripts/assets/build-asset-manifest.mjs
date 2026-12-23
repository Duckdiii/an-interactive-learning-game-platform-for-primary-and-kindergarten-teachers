#!/usr/bin/env node
// Sinh backend/src/main/resources/assets/asset-manifest.json: danh sách MỌI tài nguyên đồ họa soft-cartoon trên kho Supabase (bucket game-assets),
// mỗi tệp đúng một dòng với một vai trò, để không tệp nào bị bỏ sót và trang editor có nguồn đọc duy nhất.
//   node scripts/assets/build-asset-manifest.mjs <thư mục GameAssets> [--out <tệp>]
// Nguồn: reports/all-assets.json (đã gồm components), reports/learning-sets.json và index.csv của GameAssets (ngoài repo).
// Tệp có trên đĩa mà không báo cáo nào nhắc tới không bị bỏ: vào mục "pending" (vẫn nằm trên kho) và script cảnh báo.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GROUP_MAP, parseIndex } from './build-store-asset-catalog.mjs'

export const STORE_PREFIX = 'graphics/cartoon/soft-cartoon/'

// Vai trò theo pack: object vào catalog từ khóa (AI chọn từng hình); learning-set chọn cả bộ; scene/mascot cho theme và player; ui/reward cho giao diện.
export const ROLE_BY_PACK = {
  animals: 'object', culture: 'object', fruits: 'object', home: 'object', jobs: 'object', meals: 'object', nature: 'object',
  school: 'object', vegetables: 'object', vehicles: 'object',
  state1: 'learning-set', state2: 'learning-set', state3: 'learning-set', state4: 'learning-set', state5: 'learning-set',
  backgrounds: 'scene', mascots: 'mascot', ui: 'ui', components: 'ui', rewards: 'reward',
}
const DEFAULT_GROUP = { backgrounds: 'scenes', mascots: 'characters', components: 'ui' }
const strip = (path) => STORE_PREFIX + path.replace(/^processed\//, '')

const baseName = (path) => path.slice(path.lastIndexOf('/') + 1)

export const MANIFEST_PATH = 'graphics/manifests/soft-cartoon.json'

// Thư mục phân loại có sẵn của kho (graphics/cartoon/<loại>/<vật>/soft-cartoon-<vật>.<đuôi>) cho các vai trò không phải object.
const CATEGORY_BY_ROLE = { scene: 'backgrounds', mascot: 'characters', reward: 'effects', ui: 'ui' }
const stem = (path) => baseName(path).replace(/\.[^.]+$/, '')

/**
 * Đường dẫn trên kho theo bố cục MỚI (bản cũ `strip(...)` vẫn nằm nguyên trên kho, lưu ở legacyPath). Mọi hình nằm trong thư mục phân loại
 * có sẵn của kho, không có thư mục riêng cho soft-cartoon:
 *  - object và learning-set: graphics/cartoon/<nhóm>/<vật>/soft-cartoon-<vật>.png (cạnh biến thể cũ của cùng vật; bộ bài học ghi ở `sets`);
 *  - nền: backgrounds, linh vật: characters, phần thưởng: effects, biểu tượng và nút: ui (bản nhỏ hậu tố -256).
 * @param thumb true khi tính đường dẫn bản nhỏ 256 px của biểu tượng ui
 */
export function layoutPath({ id, role, group }, file, thumb = false) {
  if (role === 'object' || role === 'learning-set') {
    const prefix = `soft-cartoon-${GROUP_MAP[group] ?? group}-`
    if (!id.startsWith(prefix)) throw new Error(`id ${id} không theo dạng ${prefix}<vật>`)
    const item = id.slice(prefix.length)
    return `graphics/cartoon/${group}/${item}/soft-cartoon-${item}.png`
  }
  const category = CATEGORY_BY_ROLE[role]
  if (!category) throw new Error(`Chưa có bố cục cho vai trò ${role}`)
  const item = stem(file)
  const ext = baseName(file).split('.').pop()
  return `graphics/cartoon/${category}/${item}/soft-cartoon-${item}${thumb ? '-256' : ''}.${ext}`
}

/**
 * @param files tệp trên đĩa, dạng "processed/<pack>/<tên>" (png và svg)
 * @param allAssets reports/all-assets.json (bản 256 px cho ui nằm ở processed/ui-256)
 * @param indexRows hàng của index.csv (parseIndex), chỉ để lấy nhóm và từ khóa có dấu
 * @param learningSets reports/learning-sets.json
 */
export function buildManifest({ files, allAssets, indexRows, learningSets }) {
  const onDisk = new Set(files)
  const indexByPath = new Map(indexRows.map((r) => [r.path, r]))
  const claimed = new Map()
  const ids = new Set()
  const entries = []

  const claim = (path, id) => {
    if (!onDisk.has(path)) throw new Error(`Tệp không có trên đĩa: ${path} (${id})`)
    if (claimed.has(path)) throw new Error(`Tệp bị nhận hai lần: ${path} (${claimed.get(path)} và ${id})`)
    claimed.set(path, id)
  }
  const add = (entry) => {
    if (ids.has(entry.id)) throw new Error(`id trùng: ${entry.id}`)
    ids.add(entry.id)
    entries.push(entry)
  }

  for (const a of allAssets) {
    const role = ROLE_BY_PACK[a.pack]
    if (!role) throw new Error(`Chưa có vai trò cho pack "${a.pack}" (${a.id})`)
    // Biểu tượng ui: báo cáo dùng bản 256 px (ui-256); bản đầy đủ 512 px ở ui/ cùng tên là tệp chính, bản 256 là thumb.
    const isThumb = a.path.startsWith('processed/ui-256/')
    const full = isThumb ? a.path.replace('processed/ui-256/', 'processed/ui/') : a.path
    const row = indexByPath.get(full)
    claim(full, a.id)
    if (isThumb) claim(a.path, a.id)
    const group = row?.group ?? DEFAULT_GROUP[a.pack] ?? a.pack
    add({
      id: a.id, role, pack: a.pack, group, label: a.label,
      keywords: row ? row.keywords.split(';').map((k) => k.trim()).filter(Boolean) : String(a.keywords ?? '').split(/\s+/).filter(Boolean),
      path: layoutPath({ id: a.id, role, group }, full), legacyPath: strip(full),
      ...(isThumb && { thumb: layoutPath({ id: a.id, role, group }, full, true), legacyThumb: strip(a.path) }), width: isThumb ? 512 : a.width, height: isThumb ? 512 : a.height,
      batch: a.batch, ...(a.warning && { warning: a.warning }), license: a.license?.replace(' - review pending', ' - reviewed'),
    })
  }

  const setsOf = new Map()
  for (const s of learningSets) {
    for (const id of s.ids) {
      if (!ids.has(id)) throw new Error(`Bộ bài học ${s.batch} nhắc id không có trong manifest: ${id}`)
      setsOf.set(id, [...(setsOf.get(id) ?? []), s.batch])
    }
  }
  for (const e of entries) if (setsOf.has(e.id)) e.sets = setsOf.get(e.id)

  // Tệp lạ vẫn vào cây phân loại (graphics/cartoon/<pack>/<tên>/), nhóm lấy theo thư mục pack vì chưa có báo cáo nào nói nhóm.
  const pending = files.filter((f) => !claimed.has(f)).sort().map((path) => {
    const [, pack, file] = path.split('/')
    const item = stem(file)
    return { path: `graphics/cartoon/${pack}/${item}/soft-cartoon-${item}.${file.split('.').pop()}`, legacyPath: strip(path), note: 'không có trong báo cáo nguồn nào' }
  })
  entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  return { assets: entries, learningSets, pending }
}

export function formatManifest({ assets, learningSets, pending }) {
  const description = 'Manifest MỌI tài nguyên soft-cartoon trên kho Supabase (bucket game-assets; path là bố cục hiện hành trong graphics/cartoon/<loại>/<vật>/, legacyPath là bản cũ dưới ' + STORE_PREFIX + ', manifest này nằm ở ' + MANIFEST_PATH + '). SINH TỰ ĐỘNG bằng '
    + '`node scripts/assets/build-asset-manifest.mjs <thư mục GameAssets>`; không sửa tay. role: object (vào catalog từ khóa), learning-set (chọn cả bộ), '
    + 'scene, mascot, ui, reward. url = ASSET_STORAGE_PUBLIC_URL + "/" + path. pending: tệp trên kho mà báo cáo nguồn chưa nhắc tới.'
  const lines = (arr) => arr.map((x) => `    ${JSON.stringify(x)}`).join(',\n')
  return `{\n  "description": ${JSON.stringify(description)},\n  "assets": [\n${lines(assets)}\n  ],\n  "learningSets": [\n${lines(learningSets)}\n  ],\n`
    + `  "pending": [\n${lines(pending)}\n  ]\n}\n`
}

function listFiles(dir, prefix = '') {
  return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((e) => {
    const rel = `${prefix}${e.name}`
    if (e.isDirectory()) return listFiles(dir, `${rel}/`)
    return /\.(png|svg)$/i.test(e.name) ? [rel] : []
  })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2)
  const outIdx = args.indexOf('--out')
  const out = outIdx >= 0 ? args[outIdx + 1] : fileURLToPath(new URL('../../backend/src/main/resources/assets/asset-manifest.json', import.meta.url))
  const [masterDir] = args.filter((a, i) => !a.startsWith('--') && (outIdx < 0 || i !== outIdx + 1))
  if (!masterDir) {
    console.error('Thiếu thư mục GameAssets: node scripts/assets/build-asset-manifest.mjs <thư mục GameAssets> [--out <tệp>]')
    process.exit(1)
  }
  const read = (f) => JSON.parse(readFileSync(join(masterDir, f), 'utf8'))
  const manifest = buildManifest({
    files: listFiles(masterDir, 'processed/'),
    allAssets: read('reports/all-assets.json'),
    indexRows: parseIndex(readFileSync(join(masterDir, 'index.csv'), 'utf8')),
    learningSets: read('reports/learning-sets.json'),
  })
  writeFileSync(out, formatManifest(manifest))
  const roles = {}
  for (const a of manifest.assets) roles[a.role] = (roles[a.role] ?? 0) + 1
  console.log(`Đã ghi ${out}: ${manifest.assets.length} mục`, roles, `bộ bài học ${manifest.learningSets.length}, pending ${manifest.pending.length}`)
  if (manifest.pending.length) console.warn('CẢNH BÁO pending (có trên kho nhưng báo cáo nguồn chưa nhắc):', manifest.pending.map((p) => p.path).join(', '))
}
