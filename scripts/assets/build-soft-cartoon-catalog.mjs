#!/usr/bin/env node
// Sinh backend/src/main/resources/assets/game-asset-soft-cartoon-catalog.json: danh mục hình soft-cartoon (role "object" của asset-manifest.json)
// đã chuẩn hóa để vào bộ chọn hình mà không làm hỏng các hình cũ.
//   node scripts/assets/build-soft-cartoon-catalog.mjs
// Chuẩn hóa (lý do ở docs/wiki "Pipeline chọn hình bằng đồ thị khái niệm và vector"):
//  1. Cùng khái niệm với hình cũ thì dùng đúng nhãn cũ ("Chó" -> "Con chó"): bộ chọn coi hai hình cùng nhãn là hai phong cách của một vật;
//     khác nhãn thì hòa điểm và bỏ cuộc. So nhãn bỏ loại từ đầu ("con", "cái"...) và GIỮ dấu ("kéo" khác "kẹo").
//  2. Từ khóa không dấu ngắn là bản bỏ dấu của từ có dấu ("cho" của "chó") bị bỏ, chỉ giữ dạng có dấu.
//  3. Từ khóa không dấu mà hình khác nhãn cũng có (ví dụ "dua" của dứa, dừa, đũa) bị bỏ khỏi hình mới.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { GROUP_MAP, splitKeywords } from './build-store-asset-catalog.mjs'

// Không có "cây": "Cây chuối" (cây) khác "Quả chuối" (quả).
const CLASSIFIERS = ['con', 'cái', 'chiếc', 'quả', 'trái', 'củ', 'bông', 'miếng']
const MAX_ID = 60
const MAX_SHORT = 5

export const foldPlain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim()
const hasDiacritics = (s) => foldPlain(s) !== s.normalize('NFC').toLowerCase().trim()

/** Nhãn so khái niệm: bỏ phần trong ngoặc và loại từ đứng đầu, giữ dấu. */
export function conceptKey(label) {
  const words = label.replace(/\s*\(.*\)/, '').normalize('NFC').toLowerCase().trim().split(/\s+/)
  if (words.length > 1 && CLASSIFIERS.includes(words[0])) words.shift()
  return words.join(' ')
}

/**
 * @param assets mục role "object" và "learning-set" của asset-manifest.json
 * @param old mọi hình đã có trong danh mục (repo + kho cũ): { id, label, keywords, exactKeywords }
 * @param overrides { [id]: nhãn } sửa tay cho ca bộ tự động không giải được
 */
// Từ khóa của một hình bị bỏ vì tranh với hình khác cùng cách gõ (id -> các từ khóa).
export const DROP_KEYWORDS = {
  'soft-cartoon-food-canistel': ['trứng gà'], // "trứng gà" trần là quả trứng của gà; quả lê-ki-ma gọi "quả trứng gà" hoặc "lê ki ma"
  'soft-cartoon-object-sandals': ['đôi dép'], // thuộc hình dép xỏ ngón cũ; dép quai gọi "sandals"
}

export function toSoftCartoonCatalog(assets, old, overrides = {}) {
  const oldLabelsByKey = new Map()
  for (const o of old) oldLabelsByKey.set(conceptKey(o.label), new Set([...(oldLabelsByKey.get(conceptKey(o.label)) ?? []), o.label]))
  const oldIds = new Set(old.map((o) => o.id))
  const oldGroupByLabel = new Map(old.map((o) => [o.label, o.group]))
  const report = { renamed: [], ambiguous: [], droppedShort: 0, droppedShared: [], labelConflicts: [] }

  const entries = assets.map((a) => {
    const group = GROUP_MAP[a.group]
    if (!group) throw new Error(`Nhóm ${a.group} chưa có trong GROUP_MAP (${a.id})`)
    if (!/^[a-z0-9_-]+$/.test(a.id) || a.id.length > MAX_ID) throw new Error(`id không hợp lệ: ${a.id}`)
    if (oldIds.has(a.id)) throw new Error(`id trùng hình cũ: ${a.id}`)
    let label = overrides[a.id] ?? a.label
    const hit = oldLabelsByKey.get(conceptKey(label))
    if (!overrides[a.id] && hit) {
      if (hit.size === 1) {
        const [oldLabel] = hit
        if (oldLabel !== label) report.renamed.push(`${a.id}: "${label}" -> "${oldLabel}"`)
        label = oldLabel
      } else report.ambiguous.push(`${a.id}: "${label}" ~ ${[...hit].join(' | ')}`)
    }
    const split = splitKeywords(a.keywords.join(';'))
    const dropped = new Set((DROP_KEYWORDS[a.id] ?? []).map((k) => k.normalize('NFC')))
    const keywords = split.keywords.filter((k) => !dropped.has(k))
    const exactKeywords = split.exactKeywords.filter((k) => !dropped.has(k))
    const accentedFolds = new Set(exactKeywords.map(foldPlain))
    const kept = keywords.filter((k) => {
      const copy = !/\s/.test(k) && k.length <= MAX_SHORT && accentedFolds.has(k)
      if (copy) report.droppedShort++
      return !copy
    })
    // Cùng nhãn là cùng khái niệm nên phải cùng nhóm với hình cũ (GameAssetCatalogTest).
    return { id: a.id, label, path: a.path, group: oldGroupByLabel.get(label) ?? group, family: 'soft-cartoon', keywords: kept, exactKeywords, license: a.license?.replace(' - review pending', ' - reviewed') }
  })

  // Từ khóa không dấu bị hình KHÁC NHÃN dùng chung (cũ hoặc mới) thì bỏ khỏi hình mới.
  const owners = new Map()
  const note = (label, k) => owners.set(k, new Set([...(owners.get(k) ?? []), label]))
  for (const o of old) for (const k of [...(o.keywords ?? []), ...(o.exactKeywords ?? []), o.label.replace(/\s*\(.*\)/, '')]) note(o.label, foldPlain(k))
  for (const e of entries) for (const k of [...e.keywords, ...e.exactKeywords, e.label.replace(/\s*\(.*\)/, '')]) note(e.label, foldPlain(k))
  for (const e of entries) {
    // chỉ so từ khóa không dấu và chỉ so khi nhãn khác nhau; dạng có dấu (exactKeywords) khớp phân biệt dấu nên không đụng nhau
    e.keywords = e.keywords.filter((k) => {
      const shared = [...(owners.get(foldPlain(k)) ?? [])].filter((l) => l !== e.label)
      if (shared.length) report.droppedShared.push(`${e.id}: ${k} (cũng của ${shared.slice(0, 2).join(' | ')})`)
      return !shared.length
    })
    // Nhãn không ngoặc tự thành từ khóa không dấu trong bộ khớp: nếu nhãn đó trùng từ khóa của nhãn khác thì cần sửa tay (overrides).
    const own = foldPlain(e.label.replace(/\s*\(.*\)/, ''))
    if (!e.label.includes('(')) {
      const clash = [...(owners.get(own) ?? [])].filter((l) => l !== e.label)
      if (clash.length) report.labelConflicts.push(`${e.id}: nhãn "${e.label}" trùng từ khóa của ${clash.slice(0, 3).join(' | ')}`)
    }
  }
  // Bộ lọc theo chủ đề chỉ tìm qua từ khóa hoặc nhãn: hình không còn gì để tìm là hình chết.
  const dead = entries.filter((e) => e.keywords.length === 0 && e.exactKeywords.length === 0 && e.label.includes('('))
  if (dead.length) throw new Error(`Hình không còn từ khóa nào: ${dead.map((e) => e.id).join(', ')}`)
  return { entries, report }
}

export function formatCatalog(entries) {
  const description = 'Danh mục hình soft-cartoon trên kho Supabase Storage (bucket game-assets). SINH TỰ ĐỘNG từ asset-manifest.json (role object và learning-set) bằng '
    + '`node scripts/assets/build-soft-cartoon-catalog.mjs`; không sửa tay (sửa nhãn ở LABEL_OVERRIDES trong script). Backend nối sau danh mục kho cũ; '
    + 'url = ASSET_STORAGE_PUBLIC_URL + "/" + path. Các trường khác như game-asset-catalog.json.'
  return `{\n  "description": ${JSON.stringify(description)},\n  "assets": [\n${entries.map((a) => `    ${JSON.stringify(a)}`).join(',\n')}\n  ]\n}\n`
}

// Sửa tay: id -> nhãn, khi tự động không giải được (ghi lý do ở cạnh).
export const LABEL_OVERRIDES = {
  // Cùng khái niệm với hình cũ nhưng nhãn lệch hẳn (không tự ghép được): dùng đúng nhãn cũ để thành biến thể phong cách.
  'soft-cartoon-animal-owl': 'Con cú',
  'soft-cartoon-animal-caterpillar': 'Con sâu',
  'soft-cartoon-object-drinking-glass': 'Cốc nước',
  'soft-cartoon-people-farmer': 'Bác nông dân',
  'soft-cartoon-plant-sprout': 'Cây non',
  'soft-cartoon-weather-wind': 'Gió thổi',
  'soft-cartoon-school-backpack': 'Ba lô',
  'soft-cartoon-school-globe': 'Trái Đất',
  'soft-cartoon-food-cucumber': 'Quả dưa chuột (dưa leo)',
  'soft-cartoon-food-onion': 'Củ hành',
  // Nhãn không ngoặc tự thành từ khóa không dấu, mà bỏ dấu thì trùng hình khác ("Dơi"/"Đồi", "Sói"/"Sỏi"): thêm ngoặc để nhãn
  // không thành từ khóa; phân biệt dấu do exactKeywords lo.
  'soft-cartoon-animal-bat': 'Dơi (con dơi)',
  'soft-cartoon-animal-wolf': 'Sói (con sói)',
  'soft-cartoon-food-coconut': 'Quả dừa (trái dừa)',
  'soft-cartoon-object-blanket': 'Chăn (đắp khi ngủ)',
  'soft-cartoon-object-bowl': 'Bát (đựng cơm)',
  'soft-cartoon-object-chopsticks': 'Đũa (đôi đũa)',
  'soft-cartoon-object-ladle': 'Muôi (múc canh)',
  'soft-cartoon-object-shampoo': 'Dầu gội (gội đầu)',
  'soft-cartoon-plant-grass': 'Cỏ (thảm cỏ)',
  'soft-cartoon-scene-hill': 'Đồi (quả đồi)',
  'soft-cartoon-scene-island': 'Đảo (hòn đảo)',
  'soft-cartoon-object-pebbles': 'Sỏi (hòn sỏi)',
  'soft-cartoon-weather-raindrop': 'Giọt mưa (rơi từ mây)',
  'soft-cartoon-vehicle-sailboat': 'Thuyền buồm (có cánh buồm)',
  // Hình learning-set: nhãn gần như trùng từ khóa của hình khác (khác nhau chỉ ở dấu hoặc từ phụ), thêm ngoặc để nhãn không thành từ khóa.
  'soft-cartoon-food-coconut-smoothie': 'Sinh tố dừa (làm từ dừa)',
  'soft-cartoon-food-pineapple-smoothie': 'Sinh tố dứa (làm từ dứa)',
  'soft-cartoon-food-sliced-coconut': 'Dừa cắt lát (miếng dừa)',
  'soft-cartoon-food-sliced-pineapple': 'Dứa cắt lát (miếng dứa)',
  'soft-cartoon-object-building-blocks': 'Khối xếp hình (đồ chơi)',
  'soft-cartoon-object-clothes-basket': 'Giỏ đồ (đựng quần áo)',
  'soft-cartoon-object-red-basket': 'Giỏ đỏ (màu đỏ)',
  'soft-cartoon-object-hen-egg': 'Trứng gà (quả trứng gà)',
  'soft-cartoon-object-sandals': 'Sandals (dép quai)',
  // Cùng khái niệm với hình Kenney cũ: dùng đúng nhãn cũ để thành biến thể phong cách.
  'soft-cartoon-object-stethoscope': 'Ống nghe bác sĩ',
  'soft-cartoon-object-duckling': 'Vịt con (con vịt non)',
  'soft-cartoon-object-honeybee': 'Ong mật (con ong lấy mật)',
  'soft-cartoon-object-kitten': 'Mèo con (con mèo non)',
  'soft-cartoon-object-puppy': 'Chó con (con chó non)',
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const res = fileURLToPath(new URL('../../backend/src/main/resources/assets/', import.meta.url))
  const read = (f) => JSON.parse(readFileSync(res + f, 'utf8'))
  const manifest = read('asset-manifest.json')
  const old = [...read('game-asset-catalog.json').assets, ...read('game-asset-store-catalog.json').assets]
  const { entries, report } = toSoftCartoonCatalog(manifest.assets.filter((a) => a.role === 'object' || a.role === 'learning-set'), old, LABEL_OVERRIDES)
  writeFileSync(res + 'game-asset-soft-cartoon-catalog.json', formatCatalog(entries))
  console.log(`Đã ghi game-asset-soft-cartoon-catalog.json (${entries.length} hình).`)
  console.log(`đổi nhãn theo kho cũ: ${report.renamed.length}; nhập nhằng (giữ nhãn mới): ${report.ambiguous.length}; bỏ từ khóa ngắn: ${report.droppedShort}; `
    + `bỏ từ khóa chung nhãn khác: ${report.droppedShared.length}; nhãn trùng từ khóa khác: ${report.labelConflicts.length}`)
  for (const [name, list] of [['NHẬP NHẰNG', report.ambiguous], ['NHÃN TRÙNG TỪ KHÓA', report.labelConflicts]]) if (list.length) console.log(`-- ${name}\n${list.join('\n')}`)
}
