import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

// Đọc thẳng file: vitest trả chuỗi rỗng khi import CSS.
const css = readFileSync('src/index.css', 'utf8')

// `@theme inline` không phát biến --color-play-*: viết var() tới chúng thì nền và viền thành trong suốt mà không báo lỗi.
it('reads play colours through --play-*, never the inline theme aliases', () => {
  expect(css).toContain('var(--play-surface)')
  expect(css).not.toContain('var(--color-play-')
})
