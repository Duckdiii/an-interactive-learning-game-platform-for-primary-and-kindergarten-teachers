#!/usr/bin/env node
// Áp quyết định duyệt tay (2026-12-21, từ docs/asset-concept-confusable-review.md) lên đồ thị khái niệm do build-concept-graph.mjs sinh:
// gộp khái niệm trùng, đặt quan hệ cha con, điền confusableWith đối xứng. Idempotent; build-concept-graph.mjs gọi lại nó sau khi sinh.
//   node scripts/assets/apply-concept-review.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// [giữ, gộp vào giữ]: cùng một vật, khác họ hình hoặc cách gọi. Hình và từ đồng nghĩa của khái niệm gộp chuyển sang khái niệm giữ.
export const MERGES = [
  ['people.co-giao', 'people.giao-vien'], ['plant.cay-xuong-rong', 'plant.xuong-rong'],
  ['food.qua-ca-chua', 'food.qua-ca-chua-nguyen'], ['food.qua-ca-tim', 'food.qua-ca-tim-nguyen'], ['food.cu-ca-rot', 'food.cu-ca-rot-nguyen'],
  ['animal.con-huou', 'animal.huou-sao'], ['object.tang-da', 'animal.hon-da'], ['food.rau-den', 'food.rau-den-do'], ['food.hu-muoi', 'object.lo-muoi'],
]
// [con, cha]: biến thể đặc thù (văn hóa Việt) của một khái niệm chung.
export const CHILDREN = [['object.den-long-hoi-an', 'object.den-long'], ['food.banh-mi-thit', 'food.banh-mi']]
// Cặp khác nhau thật nhưng trẻ dễ lẫn, tra theo nhãn tiếng Việt.
export const CONFUSABLE_LABELS = [
  ['Bông cải xanh', 'Bắp cải'], ['Bình đựng nước', 'Bình nước'], ['Quả táo', 'Quả táo ta'], ['Bút sáp màu', 'Bút chì màu'], ['Cây cọ vẽ', 'Cây cọ'],
  ['Xe cứu thương', 'Xe cứu hộ'], ['Nón lá', 'Nón quai thao'], ['Quả dừa', 'Cây dừa'], ['Ấm trà', 'Ấm đun nước'], ['Bút lông ngỗng', 'Bút lông'],
  ['Quân tượng cờ vua', 'Quân xe cờ vua'], ['Cái giỏ', 'Rổ'],
]
const fold = (s) => s.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')

/** @param docs Map tên tệp -> {description, concepts}; sửa tại chỗ, trả số thao tác đã làm. */
export function applyReview(docs) {
  const all = () => [...docs.values()].flatMap((d) => d.concepts)
  const find = (id) => all().find((c) => c.id === id)
  const stat = { merged: 0, children: 0, confusable: 0 }
  for (const [keepId, dropId] of MERGES) {
    const drop = find(dropId)
    if (!drop) continue // đã gộp ở lần chạy trước
    const keep = find(keepId)
    if (!keep) throw new Error(`Gộp ${dropId}: thiếu khái niệm giữ ${keepId}`)
    keep.assets = [...new Set([...keep.assets, ...drop.assets])]
    const have = new Set([keep.labelVi, ...keep.synonyms].map(fold))
    for (const t of [drop.labelVi, ...drop.synonyms]) if (!have.has(fold(t))) { keep.synonyms.push(t); have.add(fold(t)) }
    for (const d of docs.values()) d.concepts = d.concepts.filter((c) => c.id !== dropId)
    for (const c of all()) {
      if (c.parent === dropId) c.parent = keepId
      if (c.confusableWith?.includes(dropId)) c.confusableWith = [...new Set(c.confusableWith.map((x) => (x === dropId ? keepId : x)))].filter((x) => x !== c.id)
    }
    keep.confusableWith = [...new Set([...(keep.confusableWith ?? []), ...(drop.confusableWith ?? [])])].filter((x) => x !== keepId && x !== dropId)
    stat.merged++
  }
  for (const [childId, parentId] of CHILDREN) {
    const child = find(childId)
    if (!child) throw new Error(`Thiếu khái niệm con ${childId}`)
    if (!find(parentId)) throw new Error(`Thiếu khái niệm cha ${parentId}`)
    if (child.parent !== parentId) { child.parent = parentId; stat.children++ }
  }
  const byLabel = (label) => {
    const hits = all().filter((c) => c.labelVi === label && c.assets.length)
    if (hits.length !== 1) throw new Error(`Nhãn "${label}" khớp ${hits.length} khái niệm, cần đúng 1`)
    return hits[0]
  }
  for (const [x, y] of CONFUSABLE_LABELS) {
    const [a, b] = [byLabel(x), byLabel(y)]
    for (const [p, q] of [[a, b], [b, a]]) if (!p.confusableWith.includes(q.id)) { p.confusableWith.push(q.id); stat.confusable++ }
  }
  return stat
}

const line = (c) => `    ${JSON.stringify(c)}`
export function applyReviewToDir(dir) {
  const docs = new Map(readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [f, JSON.parse(readFileSync(dir + f, 'utf8'))]))
  const stat = applyReview(docs)
  for (const [f, d] of docs) writeFileSync(dir + f, `{\n  "description": ${JSON.stringify(d.description)},\n  "concepts": [\n${d.concepts.map(line).join(',\n')}\n  ]\n}\n`)
  return stat
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(applyReviewToDir(fileURLToPath(new URL('../../backend/src/main/resources/assets/concepts/', import.meta.url))))
}
