import { describe, expect, it } from 'vitest'
import { journeyLayout, MAP_WIDTH } from './journeyLayout'

describe('journeyLayout', () => {
  it('8 câu: hai hàng chữ U như bản vẽ, rương ở đầu trái hàng dưới', () => {
    const layout = journeyLayout(8)

    expect(layout.stations.map(({ x }) => x)).toEqual([150, 310, 470, 630, 630, 470, 310, 150])
    expect(layout.stations.map(({ y }) => y)).toEqual([236, 236, 236, 236, 426, 426, 426, 426])
    expect(layout.height).toBe(520)
    expect(layout.start).toEqual({ x: 55, y: 236 })
    expect(layout.finish).toEqual({ x: 70, y: 426 })
    expect(layout.path).toBe('M 55 236 L 630 236 C 748 236 748 426 630 426 L 70 426')
    expect(layout.crossings).toEqual([{ x: 718.5, y: 287 }])
  })

  it('hàng cuối thiếu trạm: rương đứng ngay sau trạm cuối, đúng chiều đi của hàng', () => {
    const odd = journeyLayout(6)
    expect(odd.stations.slice(4)).toEqual([{ x: 630, y: 426 }, { x: 470, y: 426 }])
    expect(odd.finish).toEqual({ x: 390, y: 426 })

    const even = journeyLayout(10)
    expect(even.stations.slice(8)).toEqual([{ x: 150, y: 616 }, { x: 310, y: 616 }])
    expect(even.finish).toEqual({ x: 390, y: 616 })
    // Khúc quành thứ hai nằm bên trái.
    expect(even.crossings[1]).toEqual({ x: 61.5, y: 477 })
  })

  it('1 câu và 20 câu vẫn nằm trong khung, không có sông khi chỉ một hàng', () => {
    const one = journeyLayout(1)
    expect(one.stations).toEqual([{ x: 150, y: 236 }])
    expect(one.crossings).toEqual([])
    expect(one.height).toBe(330)

    const many = journeyLayout(20)
    expect(many.stations).toHaveLength(20)
    expect(many.crossings).toHaveLength(4)
    for (const { x, y } of [...many.stations, many.finish]) {
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(MAP_WIDTH)
      expect(y).toBeLessThan(many.height)
    }
  })

  it('số câu không hợp lệ thì coi như một trạm', () => {
    expect(journeyLayout(0).stations).toHaveLength(1)
    expect(journeyLayout(-3).stations).toHaveLength(1)
  })
})
