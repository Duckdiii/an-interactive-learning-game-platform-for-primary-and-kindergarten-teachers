import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildManifest, formatManifest, STORE_PREFIX } from './build-asset-manifest.mjs'
import { copyPlan } from './copy-soft-cartoon-layout.mjs'

const asset = (over) => ({ id: 'soft-cartoon-animal-dog', pack: 'animals', label: 'Chó', path: 'processed/animals/dog.png', width: 512, height: 512,
  keywords: 'chó cho dog', batch: 'animals-001', warning: '', license: 'AI-generated', ...over })
const idx = (over) => ({ path: 'processed/animals/dog.png', group: 'animals', keywords: 'chó; cho; dog', ...over })
const base = { files: ['processed/animals/dog.png'], allAssets: [asset()], indexRows: [idx()], learningSets: [] }

test('maps each pack to a role, takes group and accented keywords from index.csv, and prefixes the storage path', () => {
  const { assets, pending } = buildManifest(base)
  assert.deepEqual(assets, [{ id: 'soft-cartoon-animal-dog', role: 'object', pack: 'animals', group: 'animals', label: 'Chó',
    keywords: ['chó', 'cho', 'dog'], path: 'graphics/cartoon/animals/dog/soft-cartoon-dog.png', legacyPath: `${STORE_PREFIX}animals/dog.png`, width: 512, height: 512, batch: 'animals-001', license: 'AI-generated' }])
  assert.deepEqual(pending, [])
})

test('ui icons: the 512 px file is the main path and the 256 px file is kept as thumb, both accounted for', () => {
  const { assets, pending } = buildManifest({
    ...base,
    files: ['processed/ui/home.png', 'processed/ui-256/home.png'],
    allAssets: [asset({ id: 'soft-cartoon-ui-home', pack: 'ui', path: 'processed/ui-256/home.png', width: 256, height: 256 })],
    indexRows: [idx({ path: 'processed/ui/home.png', group: 'objects' })],
  })
  assert.equal(assets[0].role, 'ui')
    assert.equal(assets[0].path, 'graphics/cartoon/ui/home/soft-cartoon-home.png')
  assert.equal(assets[0].thumb, 'graphics/cartoon/ui/home/soft-cartoon-home-256.png')
  assert.equal(assets[0].legacyThumb, `${STORE_PREFIX}ui-256/home.png`)
  assert.deepEqual(pending, [])
})

test('layout: every image lives in an existing category folder, never in a soft-cartoon folder, and the copy plan skips paths that did not move', () => {
  const { assets } = buildManifest({
    files: ['processed/state1/a.png', 'processed/backgrounds/farm.png', 'processed/mascots/bear.png', 'processed/components/btn.svg'],
    allAssets: [asset({ id: 'soft-cartoon-food-a', pack: 'state1', batch: 'state1-001', path: 'processed/state1/a.png' }), asset({ id: 'bg', pack: 'backgrounds', path: 'processed/backgrounds/farm.png' }),
      asset({ id: 'm', pack: 'mascots', path: 'processed/mascots/bear.png' }), asset({ id: 'btn', pack: 'components', path: 'processed/components/btn.svg' })],
    indexRows: [idx({ path: 'processed/state1/a.png', group: 'food' })],
    learningSets: [{ batch: 'state1-001', ids: ['soft-cartoon-food-a'] }],
  })
  const byId = Object.fromEntries(assets.map((a) => [a.id, a]))
  assert.equal(byId.bg.path, 'graphics/cartoon/backgrounds/farm/soft-cartoon-farm.png')
  assert.equal(byId.m.path, 'graphics/cartoon/characters/bear/soft-cartoon-bear.png')
  assert.equal(byId.btn.path, 'graphics/cartoon/ui/btn/soft-cartoon-btn.svg')
  assert.deepEqual(byId['soft-cartoon-food-a'].sets, ['state1-001'])
  assert.equal(byId['soft-cartoon-food-a'].path, 'graphics/cartoon/food/a/soft-cartoon-a.png')
  for (const a of assets) assert.doesNotMatch(a.path, /\/soft-cartoon\//)
  assert.deepEqual(copyPlan({ assets: [byId.bg, { ...byId.m, path: byId.m.legacyPath }] }).map((p) => p.to), [byId.bg.path]) // path trùng bản cũ thì không cần chép
  assert.throws(() => copyPlan({ assets: [byId.bg, { ...byId.bg, id: 'dup' }] }), /cùng đường dẫn mới/)
})

test('learning-set images list the sets they belong to, components are ui, backgrounds and mascots get their roles', () => {
  const { assets } = buildManifest({
    files: ['processed/state1/a.png', 'processed/backgrounds/farm.png', 'processed/mascots/bear.png', 'processed/components/btn.svg'],
    allAssets: [asset({ id: 'soft-cartoon-food-a', pack: 'state1', path: 'processed/state1/a.png' }), asset({ id: 'bg', pack: 'backgrounds', path: 'processed/backgrounds/farm.png' }),
      asset({ id: 'm', pack: 'mascots', path: 'processed/mascots/bear.png' }), asset({ id: 'btn', pack: 'components', path: 'processed/components/btn.svg' })],
    indexRows: [idx({ path: 'processed/state1/a.png', group: 'food' })],
    learningSets: [{ batch: 'state1-001', mode: 'matching', ids: ['soft-cartoon-food-a'] }],
  })
  const by = Object.fromEntries(assets.map((a) => [a.id, a]))
  assert.equal(by['soft-cartoon-food-a'].role, 'learning-set'); assert.deepEqual(by['soft-cartoon-food-a'].sets, ['state1-001'])
  assert.equal(by.bg.role, 'scene'); assert.equal(by.bg.group, 'scenes')
  assert.equal(by.m.role, 'mascot')
  assert.equal(by.btn.role, 'ui')
})

test('a file on disk that no report mentions is kept as pending, never dropped', () => {
  const { pending } = buildManifest({ ...base, files: [...base.files, 'processed/vehicles/cyclo.png'] })
  assert.deepEqual(pending.map((p) => [p.path, p.legacyPath]), [['graphics/cartoon/vehicles/cyclo/soft-cartoon-cyclo.png', `${STORE_PREFIX}vehicles/cyclo.png`]])
})

test('fails loudly on a missing file, a file claimed twice, a duplicate id, an unknown pack and an unknown learning-set id', () => {
  assert.throws(() => buildManifest({ ...base, files: [] }), /không có trên đĩa/)
  assert.throws(() => buildManifest({ ...base, allAssets: [asset(), asset({ id: 'other' })] }), /nhận hai lần/)
  assert.throws(() => buildManifest({ ...base, files: ['processed/animals/dog.png', 'processed/animals/cat.png'],
    allAssets: [asset(), asset({ path: 'processed/animals/cat.png' })] }), /id trùng/)
  assert.throws(() => buildManifest({ ...base, allAssets: [asset({ pack: 'mystery' })] }), /Chưa có vai trò/)
  assert.throws(() => buildManifest({ ...base, learningSets: [{ batch: 's', ids: ['nope'] }] }), /không có trong manifest/)
})

test('formatManifest output is valid JSON with the three sections', () => {
  const parsed = JSON.parse(formatManifest(buildManifest(base)))
  assert.equal(parsed.assets.length, 1)
  assert.deepEqual(parsed.pending, [])
  assert.ok(Array.isArray(parsed.learningSets))
})
