import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { audioContentType, libraryAudio, runtimeAudio } from './upload-audio.mjs'

function touch(root, rel) {
  mkdirSync(join(root, rel, '..'), { recursive: true })
  writeFileSync(join(root, rel), 'x')
}

test('audio content types', () => {
  assert.equal(audioContentType('a/b.MP3'), 'audio/mpeg')
  assert.equal(audioContentType('a/b.ogg'), 'audio/ogg')
  assert.equal(audioContentType('a/b.wav'), 'audio/wav')
  assert.throws(() => audioContentType('a/b.txt'), /Không hỗ trợ/)
})

test('runtime audio keeps the path under frontend/public so the frontend can rebuild the url', () => {
  const root = mkdtempSync(join(tmpdir(), 'pub-'))
  for (const rel of ['sounds/correct.wav', 'sounds/feedback/try-again.mp3', 'assets/music/m.ogg', 'assets/animals/dog.svg', 'favicon.svg']) touch(root, rel)
  const paths = runtimeAudio(root).map((i) => i.storagePath).sort()
  assert.deepEqual(paths, ['audio/assets/music/m.ogg', 'audio/sounds/correct.wav', 'audio/sounds/feedback/try-again.mp3'])
})

test('library audio gets safe names under audio/library and ignores non-audio files', () => {
  const root = mkdtempSync(join(tmpdir(), 'lib-'))
  for (const rel of ['audio/music/calm/Tiếng chim.ogg', 'audio/sounds/animals/dog.mp3', 'audio/readme.txt']) touch(root, rel)
  const paths = libraryAudio(root).map((i) => i.storagePath).sort()
  assert.deepEqual(paths, ['audio/library/music/calm/Tieng-chim.ogg', 'audio/library/sounds/animals/dog.mp3'])
})
