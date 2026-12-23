import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyReview, MERGES } from './apply-concept-review.mjs'

const c = (id, labelVi, extra = {}) => ({ id, labelVi, parent: 'g', synonyms: [], confusableWith: [], assets: [id + '-img'], ...extra })

test('merge moves assets and terms to the kept concept, drops the other and repoints references', () => {
  const [keepId, dropId] = MERGES[0]
  const docs = new Map([['a.json', { description: 'd', concepts: [
    c(keepId, 'Cô giáo', { synonyms: ['giáo viên nữ'] }), c(dropId, 'Giáo viên', { synonyms: ['thầy cô'] }),
    c('other', 'Khác', { confusableWith: [dropId] }), c('kid', 'Con', { parent: dropId }),
  ] }]])
  // Các cặp gộp khác chưa có trong dữ liệu giả nên bị bỏ qua; ba bước sau cần dữ liệu thật nên chỉ gọi phần gộp.
  const all = docs.get('a.json').concepts
  const before = all.length
  assert.throws(() => applyReview(docs), /Thiếu khái niệm con|khớp 0/) // thiếu cha con và nhãn dễ nhầm: lỗi rõ ràng, không im lặng
  const kept = docs.get('a.json').concepts.find((x) => x.id === keepId)
  assert.deepEqual(kept.assets, [keepId + '-img', dropId + '-img'])
  assert.ok(kept.synonyms.includes('Giáo viên') && kept.synonyms.includes('thầy cô'))
  assert.equal(docs.get('a.json').concepts.length, before - 1)
  assert.deepEqual(docs.get('a.json').concepts.find((x) => x.id === 'other').confusableWith, [keepId])
  assert.equal(docs.get('a.json').concepts.find((x) => x.id === 'kid').parent, keepId)
})
