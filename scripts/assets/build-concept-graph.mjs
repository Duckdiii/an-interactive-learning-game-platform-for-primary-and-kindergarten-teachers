#!/usr/bin/env node
// Sinh đồ thị khái niệm cho mọi nhóm hình (backend/src/main/resources/assets/concepts/<nhóm>.json) từ ba danh mục hình:
//   node scripts/assets/build-concept-graph.mjs
// Quy tắc (cùng luật kiểm của ConceptGraph.java):
//  - Mỗi nhãn là một khái niệm: mọi hình cùng nhãn (mọi họ phong cách) là hình của khái niệm đó. Nhãn trong ngoặc chỉ để phân biệt,
//    không đưa vào tên khái niệm trừ khi trùng tên khác.
//  - Nhóm cha là nút theo nhóm của danh mục (food, object...), không có hình.
//  - Đồng nghĩa lấy từ từ khóa có dấu (exactKeywords) của hình; cụm đã thuộc khái niệm khác thì bỏ (cụm trùng làm bộ chọn hòa điểm).
//  - Nhóm animal đã có file soạn tay (animal.json): chỉ thêm hình cùng nhãn vào khái niệm sẵn có, hình con vật còn lại thành khái niệm
//    con của "animal" trong animal-more.json.
//  - confusableWith để trống: cặp dễ nhầm cần người duyệt (xem scripts/assets/concept-graph-mermaid.mjs).
// Bản nháp tự sinh, CHƯA qua người duyệt.
import { readFileSync, writeFileSync } from 'node:fs'
import { applyReviewToDir } from './apply-concept-review.mjs'
import { fileURLToPath } from 'node:url'

const fold = (s) => s.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')
const ascii = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const stripParen = (s) => s.replace(/\s*\(.*\)/, '').trim()

export const GROUP_LABELS = {
  food: 'Đồ ăn và thức uống', object: 'Đồ vật', plant: 'Cây cối', vehicle: 'Phương tiện', scene: 'Cảnh vật', school: 'Đồ dùng học tập',
  weather: 'Thời tiết', body: 'Bộ phận cơ thể', music: 'Âm nhạc', furniture: 'Đồ nội thất', space: 'Vũ trụ', people: 'Con người và nghề nghiệp',
  clothes: 'Quần áo', flag: 'Cờ các nước', number: 'Chữ số',
}

/** Dựng khái niệm cho một nhóm. `taken` là tập cụm (đã fold) đang thuộc khái niệm khác, được cập nhật tại chỗ. */
export function conceptsForGroup(group, entries, taken, usedIds, ownerOfTerm = new Map()) {
  const byLabel = new Map()
  for (const e of entries) byLabel.set(e.label, [...(byLabel.get(e.label) ?? []), e])
  const out = []
  for (const [label, list] of byLabel) {
    let labelVi = stripParen(label)
    if (taken.has(fold(labelVi))) labelVi = label
    // Nhãn đã là cụm của khái niệm soạn tay: cùng một vật, nhập hình vào khái niệm đó thay vì tạo khái niệm trùng cụm.
    const owner = ownerOfTerm.get(fold(labelVi)) ?? ownerOfTerm.get(fold(label))
    if (owner) { owner.assets.push(...list.map((e) => e.id)); continue }
    if (taken.has(fold(labelVi))) throw new Error(`Nhãn trùng cụm đã có: ${label} (${group})`)
    taken.add(fold(labelVi))
    const synonyms = []
    for (const k of list.flatMap((e) => e.exactKeywords ?? [])) {
      if (taken.has(fold(k))) continue
      taken.add(fold(k))
      synonyms.push(k)
    }
    let id = `${group}.${ascii(stripParen(label)) || 'item'}`
    for (let n = 2; usedIds.has(id); n++) id = `${group}.${ascii(stripParen(label))}-${n}`
    usedIds.add(id)
    out.push({ id, labelVi, parent: group, synonyms, confusableWith: [], assets: list.map((e) => e.id) })
  }
  return out
}

const line = (c) => `    ${JSON.stringify(c)}`
const file = (description, concepts) => `{\n  "description": ${JSON.stringify(description)},\n  "concepts": [\n${concepts.map(line).join(',\n')}\n  ]\n}\n`

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const res = fileURLToPath(new URL('../../backend/src/main/resources/assets/', import.meta.url))
  const read = (f) => JSON.parse(readFileSync(res + f, 'utf8'))
  const all = ['game-asset-catalog.json', 'game-asset-store-catalog.json', 'game-asset-soft-cartoon-catalog.json'].flatMap((f) => read(f).assets)
  const byId = new Map(all.map((a) => [a.id, a]))

  // 1) animal.json (soạn tay): thêm hình cùng nhãn vào khái niệm sẵn có, giữ nguyên mọi trường khác.
  const animalDoc = read('concepts/animal.json')
  const taken = new Set()
  const usedIds = new Set()
  const attached = new Set()
  for (const c of animalDoc.concepts) {
    usedIds.add(c.id)
    for (const t of [c.labelVi, ...(c.synonyms ?? [])]) taken.add(fold(t))
    const labels = new Set((c.assets ?? []).map((id) => byId.get(id)?.label).filter(Boolean))
    for (const a of all) if (a.group === 'animal' && labels.has(a.label) && !c.assets.includes(a.id)) c.assets.push(a.id)
    for (const id of c.assets ?? []) attached.add(id)
  }

  // 2) Con vật chưa thuộc khái niệm nào: con của "animal".
  const rest = all.filter((a) => a.group === 'animal' && !attached.has(a.id))
  const ownerOfTerm = new Map()
  for (const c of animalDoc.concepts) for (const t of [c.labelVi, ...(c.synonyms ?? [])]) ownerOfTerm.set(fold(t), c)
  const more = conceptsForGroup('animal', rest, taken, usedIds, ownerOfTerm)
  writeFileSync(res + 'concepts/animal.json', `{\n  "description": ${JSON.stringify(animalDoc.description)},\n  "concepts": [\n${animalDoc.concepts.map(line).join(',\n')}\n  ]\n}\n`)
  writeFileSync(res + 'concepts/animal-more.json', file('Con vật chưa có trong animal.json (soạn tay): tự sinh bằng scripts/assets/build-concept-graph.mjs, chưa qua người duyệt. Nhóm cha là "animal".', more))

  // 3) Các nhóm còn lại: một nút nhóm + mỗi nhãn một khái niệm.
  const groups = [...new Set(all.map((a) => a.group))].filter((g) => g !== 'animal')
  let total = more.length
  for (const g of groups) {
    if (!GROUP_LABELS[g]) throw new Error(`Nhóm ${g} chưa có tên tiếng Việt trong GROUP_LABELS`)
    const root = { id: g, labelVi: GROUP_LABELS[g], synonyms: [], confusableWith: [], assets: [] }
    if (usedIds.has(root.id)) throw new Error(`Id nhóm trùng: ${g}`)
    usedIds.add(g)
    taken.add(fold(root.labelVi))
    const items = conceptsForGroup(g, all.filter((a) => a.group === g), taken, usedIds)
    total += items.length
    writeFileSync(res + `concepts/${g}.json`, file(`Đồ thị khái niệm nhóm ${g}: tự sinh bằng scripts/assets/build-concept-graph.mjs từ ba danh mục hình, chưa qua người duyệt. Mỗi nhãn một khái niệm, gồm mọi biến thể phong cách.`, [root, ...items]))
  }
  // Quyết định duyệt tay (gộp, cha con, dễ nhầm) áp sau cùng để bản tự sinh không làm mất chúng.
  const review = applyReviewToDir(res + 'concepts/')
  console.log('Áp quyết định duyệt:', review)
  console.log(`Đã ghi ${groups.length} nhóm + animal-more; ${total} khái niệm mới, animal.json thêm hình vào khái niệm cũ.`)
}
