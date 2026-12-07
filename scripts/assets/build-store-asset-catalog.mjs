#!/usr/bin/env node
// Sinh backend/src/main/resources/assets/game-asset-store-catalog.json: danh mục hình nằm trên kho Supabase Storage (bucket game-assets),
// lấy từ index.csv của thư mục tài nguyên gốc của nhóm (không có trong repo nên phải truyền đường dẫn).
//   node scripts/assets/build-store-asset-catalog.mjs <thư mục tài nguyên gốc>
// Chỉ lấy hình đã gắn nhãn vật, chưa có trong repo, và mỗi (nhóm, vật, họ phong cách) một hình, không trùng với hình đã có trong repo:
// nhiều biến thể cùng họ của cùng một vật chỉ làm bộ gán hình chọn ngẫu nhiên. path là đường dẫn trong bucket, giống đường dẫn trong thư mục gốc.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Nhóm của thư mục gốc (số nhiều) sang nhóm của danh mục game; nhóm không có ở đây (nền CPF, ui...) không vào danh mục.
export const GROUP_MAP = {
  animals: 'animal', 'board-games': 'object', body: 'body', clothes: 'clothes', flags: 'flag', food: 'food', furniture: 'furniture', music: 'music',
  numbers: 'number', objects: 'object', people: 'people', plants: 'plant', scenes: 'scene', school: 'school', space: 'space',
  vehicles: 'vehicle', weather: 'weather',
}
const IMAGE_EXT = /\.(svg|png)$/i
const MAX_ID = 60 // trường asset của đầu ra AI dài tối đa 60 ký tự
const SAFE_PATH = /^[A-Za-z0-9._/-]+$/

export function parseIndex(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean)
  const header = lines[0].split(',')
  return lines.slice(1).map((line) => {
    const cells = line.slice(1, -1).split('","').map((v) => v.replaceAll('""', '"'))
    return Object.fromEntries(header.map((h, i) => [h, cells[i] ?? '']))
  })
}

/** "a; b; c" -> từ khóa không dấu (ASCII) và từ khóa có dấu (khớp nguyên từ), như danh mục hiện có. */
export function splitKeywords(raw) {
  const words = [...new Set(raw.split(';').map((w) => w.trim().toLowerCase()).filter(Boolean))]
  return { keywords: words.filter((w) => /^[\x20-\x7e]+$/.test(w)), exactKeywords: words.filter((w) => !/^[\x20-\x7e]+$/.test(w)) }
}

/** @param repoIds id đã có trong danh mục của repo (không được trùng) */
export function toStoreCatalog(rows, repoIds) {
  const covered = new Set(rows.filter((r) => r.in_repo).map((r) => `${r.group}/${r.item}/${r.family}`))
  const taken = new Set(repoIds)
  const assets = []
  // Thứ tự mã ký tự (không localeCompare) để kết quả ổn định giữa các máy; biến thể đứng đầu của mỗi (vật, họ) được giữ.
  for (const r of [...rows].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))) {
    const group = GROUP_MAP[r.group]
    if (r.kind !== 'graphics' || !group || !r.item || !r.label_vi || r.in_repo || !IMAGE_EXT.test(r.path)) continue
    const concept = `${r.group}/${r.item}/${r.family}`
    if (covered.has(concept)) continue
    covered.add(concept)
    // MediaUrlPolicy từ chối URL có khoảng trắng, %, \, "..": AI được đưa id mà URL bị Layer 2 chặn thì vòng sinh lại thất bại.
    if (!SAFE_PATH.test(r.path) || r.path.includes('..')) throw new Error(`Đường dẫn có ký tự không dùng được trong URL kho: ${r.path}`)
    // Id theo vật (mỗi nhóm, vật, họ chỉ một hình nên không trùng), không theo tên file: AI hay tự đoán id theo tên vật, nên id
    // như genericItem_color_001 hay chữ hoa (kenney-flag-JP cạnh kenney-flag-th) làm AI đoán sai, mà id lạ thì mất hình.
    const id = `${r.family}-${group}-${r.item}`.toLowerCase()
    if (!/^[a-z0-9_-]+$/.test(id)) throw new Error(`id có ký tự ngoài a-z, 0-9, _ và - (sửa cột item trong index.csv): ${id}`)
    if (id.length > MAX_ID) throw new Error(`id dài quá ${MAX_ID} ký tự: ${id}`)
    if (taken.has(id)) throw new Error(`id trùng: ${id} (${r.path})`)
    taken.add(id)
    assets.push({ id, label: r.label_vi, path: r.path, group, family: r.family, ...splitKeywords(r.keywords), license: r.license })
  }
  // Bộ lọc hình theo chủ đề chỉ tìm qua từ khóa: hình thiếu từ khóa thì AI không bao giờ được đưa tới, nên bắt bổ sung index.csv.
  const noKeywords = assets.filter((a) => a.keywords.length === 0).map((a) => a.path)
  if (noKeywords.length) throw new Error(`Thiếu từ khóa không dấu trong index.csv:\n${noKeywords.join('\n')}`)
  return assets
}

export function formatStoreCatalog(assets) {
  const description = 'Danh mục hình trên kho Supabase Storage (bucket game-assets). SINH TỰ ĐỘNG từ index.csv của thư mục tài nguyên gốc bằng '
    + '`node scripts/assets/build-store-asset-catalog.mjs <thư mục gốc>`; không sửa tay. Backend nối sau danh mục trong repo; '
    + 'url = ASSET_STORAGE_PUBLIC_URL + "/" + path. Các trường khác như game-asset-catalog.json.'
  return `{\n  "description": ${JSON.stringify(description)},\n  "assets": [\n${assets.map((a) => `    ${JSON.stringify(a)}`).join(',\n')}\n  ]\n}\n`
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const masterDir = process.argv[2]
  if (!masterDir) {
    console.error('Thiếu đường dẫn thư mục tài nguyên gốc: node scripts/assets/build-store-asset-catalog.mjs <thư mục gốc>')
    process.exit(1)
  }
  const resources = fileURLToPath(new URL('../../backend/src/main/resources/assets/', import.meta.url))
  const repoIds = JSON.parse(readFileSync(join(resources, 'game-asset-catalog.json'), 'utf8')).assets.map((a) => a.id)
  const assets = toStoreCatalog(parseIndex(readFileSync(join(masterDir, 'index.csv'), 'utf8')), repoIds)
  writeFileSync(join(resources, 'game-asset-store-catalog.json'), formatStoreCatalog(assets))
  console.log(`Đã ghi game-asset-store-catalog.json (${assets.length} hình).`)
}
