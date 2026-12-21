import { describe, expect, it } from 'vitest'
import { ILLUSTRATION_SIZE, countGridShape, illustrationGrid } from './mediaLayout'

describe('countGridShape', () => {
  it('đến 5 hình một hàng, nhiều hơn thì chia hàng 5', () => {
    expect(countGridShape(1)).toEqual({ columns: 1, rows: 1 })
    expect(countGridShape(3)).toEqual({ columns: 3, rows: 1 })
    expect(countGridShape(5)).toEqual({ columns: 5, rows: 1 })
    expect(countGridShape(6)).toEqual({ columns: 5, rows: 2 })
    expect(countGridShape(12)).toEqual({ columns: 5, rows: 3 })
    expect(countGridShape(20)).toEqual({ columns: 5, rows: 4 })
  })

  it('mọi số từ 1 đến 20: đủ chỗ cho từng hình và không thừa cả một hàng', () => {
    for (let count = 1; count <= 20; count++) {
      const { columns, rows } = countGridShape(count)
      expect(columns * rows).toBeGreaterThanOrEqual(count)
      expect(columns * (rows - 1)).toBeLessThan(count)
    }
  })
})

describe('illustrationGrid', () => {
  for (let count = 1; count <= 10; count++) {
    it(`${count} hình: đủ số hình, nằm trọn trong ô, không chồng nhau`, () => {
      const cells = illustrationGrid(count)
      expect(cells).toHaveLength(count)
      for (const c of cells) {
        expect(c.x).toBeGreaterThanOrEqual(0)
        expect(c.y).toBeGreaterThanOrEqual(0)
        expect(c.x + c.size).toBeLessThanOrEqual(ILLUSTRATION_SIZE)
        expect(c.y + c.size).toBeLessThanOrEqual(ILLUSTRATION_SIZE)
      }
      for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
          const [a, b] = [cells[i], cells[j]]
          expect(a.x + a.size <= b.x || b.x + b.size <= a.x || a.y + a.size <= b.y || b.y + b.size <= a.y).toBe(true)
        }
      }
    })
  }
})
