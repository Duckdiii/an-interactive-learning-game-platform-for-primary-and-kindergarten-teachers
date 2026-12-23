import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STORE_PREFIX } from './build-asset-manifest.mjs'
import { deletable } from './delete-soft-cartoon-legacy.mjs'

const P = STORE_PREFIX

test('only paths under the legacy prefix that moved are deletable, each mapped to its current copy', () => {
  const manifest = {
    assets: [
      { id: 'soft-cartoon-animal-cat', role: 'object', pack: 'animals', batch: 'b', legacyPath: `${P}animals/cat.png`, path: 'graphics/cartoon/animals/cat/soft-cartoon-cat.png' },
      { id: 'soft-cartoon-food-a', role: 'learning-set', pack: 'state1', batch: 'state1-001', legacyPath: `${P}state1/a.png`, path: 'graphics/cartoon/food/a/soft-cartoon-a.png' },
      { id: 'u', role: 'ui', pack: 'ui', batch: 'b', legacyPath: `${P}ui/home.png`, path: 'graphics/cartoon/ui/home/soft-cartoon-home.png',
        legacyThumb: `${P}ui-256/home.png`, thumb: 'graphics/cartoon/ui/home/soft-cartoon-home-256.png' },
    ],
    pending: [{ legacyPath: `${P}vehicles/cyclo.png`, path: 'graphics/cartoon/vehicles/cyclo/soft-cartoon-cyclo.png' }],
  }
  const map = deletable(manifest)
  assert.equal(map.get(`${P}animals/cat.png`), 'graphics/cartoon/animals/cat/soft-cartoon-cat.png')
  assert.equal(map.get(`${P}learning-sets/state1-001/a.png`), 'graphics/cartoon/food/a/soft-cartoon-a.png') // bố cục trung gian
  assert.equal(map.get(`${P}ui/thumb/home.png`), 'graphics/cartoon/ui/home/soft-cartoon-home-256.png')
  assert.equal(map.get(`${P}vehicles/cyclo.png`), 'graphics/cartoon/vehicles/cyclo/soft-cartoon-cyclo.png')
  assert.equal(map.get(`${P}manifest.json`), 'graphics/manifests/soft-cartoon.json')
  // Mọi khóa đều nằm dưới tiền tố cũ: không bao giờ xóa ngoài nó.
  for (const key of map.keys()) assert.ok(key.startsWith(P), key)
  assert.equal(map.has('graphics/cartoon/animals/dog/fluent-dog.svg'), false)
})
