import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatStoreCatalog, parseIndex, splitKeywords, toStoreCatalog } from './build-store-asset-catalog.mjs'

const HEADER = 'path,kind,style,family,group,item,label_vi,keywords,source,license,in_repo,original_paths'
const row = (p) => {
  const r = { path: '', kind: 'graphics', style: 'cartoon', family: 'fluent', group: 'vehicles', item: 'lorry', label_vi: 'Xe tải',
    keywords: 'xe tai; xe tải; lorry', source: '', license: 'MIT', in_repo: '', original_paths: '', ...p }
  return HEADER.split(',').map((h) => `"${String(r[h]).replaceAll('"', '""')}"`).join(',')
}
const csv = (...rows) => `﻿${HEADER}\r\n${rows.join('\r\n')}\r\n`

test('keeps labelled images that are new to the repo and builds ids, keywords and paths', () => {
  const rows = parseIndex(csv(row({ path: 'graphics/cartoon/vehicles/lorry/fluent-lorry.svg' })))
  assert.deepEqual(toStoreCatalog(rows, []), [{ id: 'fluent-vehicle-lorry', label: 'Xe tải', path: 'graphics/cartoon/vehicles/lorry/fluent-lorry.svg',
    group: 'vehicle', family: 'fluent', keywords: ['xe tai', 'lorry'], exactKeywords: ['xe tải'], license: 'MIT' }])
})

test('keeps one image per (item, family), skips the repo ones and their variants, unlabelled, unmapped groups and non-images', () => {
  const rows = parseIndex(csv(
    row({ path: 'graphics/cartoon/animals/bear/kenney-bear.png', group: 'animals', item: 'bear', family: 'kenney', in_repo: '/assets/kenney/animals/bear.png' }),
    row({ path: 'graphics/cartoon/animals/bear/kenney-bear-square.png', group: 'animals', item: 'bear', family: 'kenney' }),
    row({ path: 'graphics/cartoon/animals/bear/noto-bear.svg', group: 'animals', item: 'bear', family: 'noto' }),
    row({ path: 'graphics/cartoon/animals/buffalo/kenney-buffalo-round.png', group: 'animals', item: 'buffalo', family: 'kenney' }),
    row({ path: 'graphics/cartoon/animals/buffalo/kenney-buffalo-round-outline.png', group: 'animals', item: 'buffalo', family: 'kenney' }),
    row({ path: 'graphics/cartoon/vehicles/x/fluent-x.svg', label_vi: '' }),
    row({ path: 'graphics/cartoon/ui/check/fluent-check.svg', group: 'ui' }),
    row({ path: 'audio/sounds/animals/cat/a.mp3', kind: 'audio' }),
    row({ path: 'graphics/cartoon/vehicles/lorry/fluent-lorry.txt' }),
  ))
  assert.deepEqual(toStoreCatalog(rows, []).map((a) => a.id), ['noto-animal-bear', 'kenney-animal-buffalo'])
})

test('ids come from the item, not from numbered file names the AI cannot guess', () => {
  const rows = parseIndex(csv(row({ path: 'graphics/cartoon/objects/_packs/kenney-generic-items/PNG/Colored/genericItem_color_001.png',
    family: 'kenney', group: 'objects', item: 'drill', label_vi: 'Máy khoan', keywords: 'may khoan; drill' })))
  assert.equal(toStoreCatalog(rows, [])[0].id, 'kenney-object-drill')
})

test('board-game icons join the object group', () => {
  const rows = parseIndex(csv(row({ path: 'graphics/cartoon/board-games/_packs/kenney-board-game-icons/Vector/Tinted/dice_1.svg',
    family: 'kenney', group: 'board-games', item: 'dice-1', label_vi: 'Xúc xắc 1 chấm', keywords: 'xuc xac; dice' })))
  assert.equal(toStoreCatalog(rows, [])[0].id, 'kenney-object-dice-1')
})

test('ids are lower case slugs like the repo ids, even when the item is not', () => {
  const rows = parseIndex(csv(row({ path: 'graphics/cartoon/flags/_packs/kenney-flag-pack/Vector/JP.svg', family: 'kenney', group: 'flags', item: 'JP' })))
  assert.equal(toStoreCatalog(rows, [])[0].id, 'kenney-flag-jp')
  assert.throws(() => toStoreCatalog(parseIndex(csv(row({ path: 'graphics/cartoon/vehicles/lorry/fluent-lorry.svg', item: 'red envelope' }))), []), /id có ký tự/)
  assert.throws(() => toStoreCatalog(rows, ['kenney-flag-jp']), /trùng/)
})

test('refuses ids that collide with the repo catalog or are too long for the AI output schema', () => {
  const rows = parseIndex(csv(row({ path: 'graphics/cartoon/vehicles/lorry/fluent-lorry.svg' })))
  assert.throws(() => toStoreCatalog(rows, ['fluent-vehicle-lorry']), /trùng/)
  const long = parseIndex(csv(row({ path: 'graphics/cartoon/vehicles/lorry/fluent-lorry.svg', item: 'a'.repeat(60) })))
  assert.throws(() => toStoreCatalog(long, []), /dài/)
  for (const path of ['graphics/cartoon/vehicles/lorry/fluent lorry (1).svg', 'graphics/cartoon/vehicles/lorry/../x/fluent-a.svg']) {
    assert.throws(() => toStoreCatalog(parseIndex(csv(row({ path }))), []), /ký tự/, path)
  }
  const noKeywords = parseIndex(csv(row({ path: 'graphics/cartoon/vehicles/lorry/fluent-lorry.svg', keywords: 'xe tải' })))
  assert.throws(() => toStoreCatalog(noKeywords, []), /Thiếu từ khóa/)
})

test('output is valid JSON, one asset per line', () => {
  assert.equal(splitKeywords(' A;a ; ă ;').keywords.join(), 'a')
  const text = formatStoreCatalog([{ id: 'x' }, { id: 'y' }])
  assert.deepEqual(JSON.parse(text).assets, [{ id: 'x' }, { id: 'y' }])
  assert.equal(text.split('\n').filter((l) => l.startsWith('    {')).length, 2)
  assert.equal(formatStoreCatalog([]).includes('"assets": [\n\n  ]'), true)
})
