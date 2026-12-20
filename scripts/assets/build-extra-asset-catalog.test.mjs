import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extraId, regionName, slug, toExtraCatalog } from './build-extra-asset-catalog.mjs'

const row = (storage_path, path = storage_path, status = 'uploaded') => ({ path, storage_path, status })
const names = new Intl.DisplayNames(['vi'], { type: 'region' })
const run = (storageRows, { manifest = [], index = new Map(), known = new Set(), bucketPaths = [] } = {}) => toExtraCatalog(manifest, storageRows, index, known, names, bucketPaths)

test('id ổn định, hợp lệ, không quá 60 ký tự và khác nhau khi tên tệp lặp giữa các gói', () => {
  const a = extraId('tileset', 'graphics/cartoon/tilesets/_packs/a/box.png')
  const b = extraId('tileset', 'graphics/cartoon/tilesets/_packs/b/box.png')
  assert.notEqual(a, b)
  assert.equal(a, extraId('tileset', 'graphics/cartoon/tilesets/_packs/a/box.png'))
  const long = extraId('board-game', `graphics/cartoon/board-games/${'x'.repeat(200)}.png`)
  assert.ok(long.length <= 60 && /^[a-z0-9_-]+$/.test(long), long)
  assert.equal(slug('Đáp án 1'), 'dap-an-1')
})

test('mã nước ISO ra tên tiếng Việt, chuỗi khác thì không', () => {
  assert.equal(regionName('VN', names), 'Việt Nam')
  assert.equal(regionName('vn', names), 'Việt Nam')
  assert.equal(regionName('box', names), null)
  assert.equal(regionName('1', names), null)
})

test('mỗi thư mục có đúng vai trò, chỉ lấy tệp đã tải lên và đúng đuôi ảnh', () => {
  const { entries } = run([
    row('graphics/cartoon/tilesets/_packs/k/a.png'), row('graphics/cartoon/board-games/_packs/k/b.svg'),
    row('graphics/cartoon/flags/_packs/k/Default/VN.png'), row('graphics/cartoon/backgrounds/c.png'),
    row('graphics/cartoon/ui/u.png'), row('graphics/cartoon/effects/e.png'), row('graphics/cartoon/characters/h.png'),
    row('graphics/cartoon/scenes/s.png'), row('graphics/cartoon/_project-assets/custom/bg-river.svg'),
    row('graphics/cartoon/tilesets/_packs/k/License.txt'), row('graphics/cartoon/tilesets/_packs/k/failed.png', 'x', 'failed'),
    row('graphics/cartoon/unknown-folder/dog.png'),
  ])
  assert.deepEqual(entries.map((e) => e.role).sort(), ['background', 'board-game', 'character', 'effect', 'flag', 'project', 'scene', 'tileset', 'ui'])
  assert.equal(entries.find((e) => e.role === 'flag').label, 'Cờ Việt Nam')
  assert.equal(entries.find((e) => e.role === 'project').license, 'Tự vẽ cho dự án')
})

test('không thêm hình đã có ở danh mục khác, bỏ tệp xem trước và đặt nhãn cho tên tệp chỉ là số', () => {
  const { entries, report } = run([
    row('graphics/cartoon/tilesets/known.png'), row('graphics/cartoon/tilesets/_packs/k/Preview.png'),
    row('graphics/cartoon/effects/_packs/kenney-googly-eyes/Layers/0.png'),
  ], { known: new Set(['graphics/cartoon/tilesets/known.png']) })
  assert.equal(report.skippedKnown, 1)
  assert.equal(entries.find((e) => e.role === 'preview').label, 'k Preview')
  assert.equal(entries.length, 2)
  assert.equal(entries.find((e) => e.role === 'effect').label, 'Kenney googly eyes 0')
})

test('hình manifest role nền, linh vật, thưởng, giao diện vào với nhãn của manifest; role object thì không', () => {
  const m = (id, role) => ({ id, role, label: `Nhãn ${id}`, keywords: ['a'], path: `graphics/cartoon/x/${id}.png`, license: 'AI-generated (ChatGPT) - reviewed' })
  const { entries, report } = run([], { manifest: [m('s1', 'scene'), m('m1', 'mascot'), m('r1', 'reward'), m('u1', 'ui'), m('o1', 'object'), m('l1', 'learning-set')] })
  assert.deepEqual(entries.map((e) => e.id), ['s1', 'm1', 'r1', 'u1'])
  assert.equal(report.fromManifest, 4)
})

test('id trùng thì báo lỗi thay vì ghi đè', () => {
  const m = { id: 'dup', role: 'scene', label: 'a', keywords: [], path: 'p1.png', license: '' }
  assert.throws(() => run([], { manifest: [m, { ...m, path: 'p2.png' }] }), /id trùng/)
})

test('thư mục hình theo vật: có nhãn là variant, chưa có nhãn là raw mang tên gói, tệp xem trước bị bỏ, tilemap giữ lại', () => {
  const index = new Map([['graphics/cartoon/animals/bear/fluent-bear.svg', { label_vi: 'Con gấu', keywords: 'bear;gấu', family: 'fluent', license: 'MIT' }]])
  const { entries } = run([
    row('graphics/cartoon/animals/bear/fluent-bear.svg'), row('graphics/cartoon/space/_packs/kenney-planets/Parts/light0.png'),
    row('graphics/cartoon/food/_packs/kenney-x/Tilemap/tilemap.png'), row('graphics/cartoon/food/_packs/kenney-x/Preview.png'),
  ], { index })
  assert.deepEqual(entries.map((e) => e.role).sort(), ['preview', 'raw', 'raw', 'variant'])
  assert.equal(entries.find((e) => e.role === 'variant').label, 'Con gấu')
  assert.equal(entries.find((e) => e.label.startsWith('Kenney planets')).label, 'Kenney planets light0')
})

test('hình có trên kho mà storage-paths.csv không có vẫn được thêm, nhãn bỏ tiền tố và cỡ ảnh', () => {
  const { entries } = run([row('graphics/cartoon/ui/a/b.png')], { bucketPaths: ['graphics/cartoon/ui/a/b.png', 'graphics/cartoon/ui/arrow-down/soft-cartoon-arrow-down-256.png'] })
  assert.equal(entries.length, 2)
  assert.equal(entries.find((e) => e.path.endsWith('256.png')).label, 'arrow down')
})
