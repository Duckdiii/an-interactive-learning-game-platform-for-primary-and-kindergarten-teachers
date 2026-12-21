import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseIndex } from './build-store-asset-catalog.mjs'
import { formatRepoStorePaths, toRepoStorePaths } from './build-repo-store-paths.mjs'

const HEADER = 'path,kind,style,family,group,item,label_vi,keywords,source,license,in_repo,original_paths'
const row = (p) => {
  const r = { path: '', kind: 'graphics', style: 'cartoon', family: 'fluent', group: 'animals', item: 'ant', label_vi: 'Con kiến', keywords: 'ant', source: '', license: 'MIT', in_repo: '', original_paths: '', ...p }
  return HEADER.split(',').map((h) => `"${String(r[h]).replaceAll('"', '""')}"`).join(',')
}
const csv = (...rows) => `﻿${HEADER}\r\n${rows.join('\r\n')}\r\n`
const repo = [{ id: 'fluent-animal-ant', url: '/assets/fluent/animal-ant.svg', family: 'fluent' }, { id: 'no-copy', url: '/assets/x.svg', family: 'fluent' }]

test('maps a repo image to its copy on the store and skips repo images with no copy', () => {
  const rows = parseIndex(csv(row({ path: 'graphics/cartoon/animals/ant/fluent-ant.svg', in_repo: '/assets/fluent/animal-ant.svg' })))
  assert.deepEqual(toRepoStorePaths(rows, repo), [{ id: 'fluent-animal-ant', path: 'graphics/cartoon/animals/ant/fluent-ant.svg' }])
})

test('prefers the copy of the same family, then the first path; ignores unsafe paths and non-graphics', () => {
  const rows = parseIndex(csv(
    row({ path: 'graphics/cartoon/animals/ant/a-other.svg', family: 'openmoji', in_repo: '/assets/fluent/animal-ant.svg' }),
    row({ path: 'graphics/cartoon/animals/ant/fluent-ant.svg', in_repo: '/assets/fluent/animal-ant.svg' }),
    row({ path: 'graphics/cartoon/animals/ant/fluent ant.svg', in_repo: '/assets/fluent/animal-ant.svg' }),
    row({ path: 'audio/ant.mp3', kind: 'audio', in_repo: '/assets/fluent/animal-ant.svg' }),
  ))
  assert.deepEqual(toRepoStorePaths(rows, repo), [{ id: 'fluent-animal-ant', path: 'graphics/cartoon/animals/ant/fluent-ant.svg' }])
})

test('formats one image per line', () => {
  const text = formatRepoStorePaths([{ id: 'a', path: 'p/a.svg' }, { id: 'b', path: 'p/b.svg' }])
  assert.equal(JSON.parse(text).assets.length, 2)
  assert.ok(text.includes('    {"id":"a","path":"p/a.svg"},\n'))
})
