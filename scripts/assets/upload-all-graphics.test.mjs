import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planStoragePaths, safeSegment } from './upload-all-graphics.mjs'

const SAFE = /^[A-Za-z0-9._/-]+$/

test('names with spaces, Vietnamese marks or odd characters become url-safe', () => {
  assert.equal(safeSegment('Con mèo (đen) 2.png'), 'Con-meo-den-2.png')
  assert.equal(safeSegment('Đồ vật & đồ chơi'), 'Do-vat-do-choi')
  assert.equal(safeSegment('a+b=c.svg'), 'a-b-c.svg')
  assert.throws(() => safeSegment('()'), /Không đổi được/)
  assert.throws(() => safeSegment('..'), /Không đổi được/)
})

test('safe paths stay as they are so they still match the catalog paths', () => {
  const plan = planStoragePaths(['graphics/a/cat.svg', 'graphics/b c/dog.png'])
  assert.equal(plan.get('graphics/a/cat.svg'), 'graphics/a/cat.svg')
  assert.equal(plan.get('graphics/b c/dog.png'), 'graphics/b-c/dog.png')
})

test('two names that clean up to the same path get distinct storage paths, never one overwriting the other', () => {
  const sources = ['graphics/x/cat 1.png', 'graphics/x/cat-1.png', 'graphics/x/cat_ 1.png', 'graphics/x/cat (1).png', 'graphics/x/càt 1.png']
  const plan = planStoragePaths(sources)
  const targets = [...plan.values()]
  assert.equal(new Set(targets).size, sources.length)
  assert.equal(plan.get('graphics/x/cat-1.png'), 'graphics/x/cat-1.png') // tên đã an toàn không bị đẩy sang -2
  for (const t of targets) assert.match(t, SAFE)
  assert.deepEqual(planStoragePaths([...sources].reverse()), plan) // không phụ thuộc thứ tự đọc thư mục
})
