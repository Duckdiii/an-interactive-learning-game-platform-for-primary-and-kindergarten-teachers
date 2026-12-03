import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CanvasText from './CanvasText'
import { CANVAS_FALLBACK_FONT_FAMILY, CANVAS_FONT_FAMILY } from './useCanvasFont'

const seen = vi.hoisted(() => [] as Array<Record<string, unknown>>)
vi.mock('react-konva', () => ({
  Text: (props: Record<string, unknown>) => {
    seen.push(props)
    return null
  },
}))

afterEach(() => {
  seen.length = 0
  delete (document as { fonts?: unknown }).fonts
})

describe('CanvasText', () => {
  it('vẽ bằng font của app khi font đã tải', () => {
    Object.defineProperty(document, 'fonts', { value: { load: vi.fn(), check: () => true }, configurable: true })
    render(<CanvasText text="Bé ơi" fontSize={24} />)
    expect(seen.at(-1)).toMatchObject({ text: 'Bé ơi', fontSize: 24, fontFamily: CANVAS_FONT_FAMILY })
  })

  it('dùng font dự phòng khi chưa tải; node tự đặt fontFamily thì giữ font đó', () => {
    render(<CanvasText text="A" />)
    expect(seen.at(-1)).toMatchObject({ fontFamily: CANVAS_FALLBACK_FONT_FAMILY })
    render(<CanvasText text="B" fontFamily="Courier" />)
    expect(seen.at(-1)).toMatchObject({ fontFamily: 'Courier' })
  })
})

describe('renderer trong src/games dùng CanvasText', () => {
  it('không file nào import Text thẳng từ react-konva (sẽ vẽ bằng Arial)', async () => {
    const { readFileSync, readdirSync, statSync } = await import('node:fs')
    const { join, relative, sep } = await import('node:path')
    const games = join(__dirname, '..')
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : [join(dir, name)]))
    // CpfRenderer truyền fontFamily={font} cho từng node chữ nên được phép dùng Text gốc.
    const allowed = ['common/CanvasText.tsx', 'cpf/CpfRenderer.tsx']
    const offenders = files(games)
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .map((f) => relative(games, f).split(sep).join('/'))
      .filter((f) => !allowed.includes(f))
      .filter((f) => /import\s*\{[^}]*\bText\b[^}]*\}\s*from\s*['"]react-konva['"]/.test(readFileSync(join(games, f), 'utf8')))
    expect(offenders).toEqual([])
  })
})
