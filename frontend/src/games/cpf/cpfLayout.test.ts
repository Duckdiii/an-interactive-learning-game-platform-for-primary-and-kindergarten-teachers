import { describe, expect, it } from 'vitest'
import type { CpfArrangement, CpfRegion } from '../../types/cpf-game.types'
import {
  CPF_HUD_HEIGHT,
  CPF_MIN_ITEM_SIZE,
  CPF_PROMPT_BOX,
  CPF_PROMPT_FONT_SIZES,
  CPF_STAGE_HEIGHT,
  CPF_STAGE_WIDTH,
  fitPromptFontSize,
  layoutGroup,
  overlaps,
  progressX,
  regionBox,
} from './cpfLayout'

const REGIONS: CpfRegion[] = ['TOP', 'MIDDLE', 'BOTTOM', 'LEFT', 'RIGHT', 'CENTER']
const ARRANGEMENTS: CpfArrangement[] = ['SINGLE', 'ROW', 'GRID', 'SCATTER']

describe('layoutGroup', () => {
  // Duyệt mọi tổ hợp vùng × cách xếp × số vật (1..8 lựa chọn của một màn).
  for (const region of REGIONS) {
    for (const arrangement of ARRANGEMENTS) {
      for (let count = 1; count <= 8; count++) {
        it(`${region}/${arrangement}/${count}: trong vùng, đủ lớn để chạm, không chồng nhau ở mọi màn`, () => {
          const area = regionBox(region)
          for (const variant of [0, 1, 2, 5]) {
            const boxes = layoutGroup(region, arrangement, count, variant)

            expect(boxes).toHaveLength(count)
            for (const b of boxes) {
              expect(b.w).toBeGreaterThanOrEqual(CPF_MIN_ITEM_SIZE)
              expect(b.h).toBeGreaterThanOrEqual(CPF_MIN_ITEM_SIZE)
              expect(b.x).toBeGreaterThanOrEqual(area.x - 0.001)
              expect(b.y).toBeGreaterThanOrEqual(area.y - 0.001)
              expect(b.x + b.w).toBeLessThanOrEqual(area.x + area.w + 0.001)
              expect(b.y + b.h).toBeLessThanOrEqual(area.y + area.h + 0.001)
            }
            for (let i = 0; i < boxes.length; i++) {
              for (let j = i + 1; j < boxes.length; j++) {
                expect(overlaps(boxes[i], boxes[j])).toBe(false)
              }
            }
          }
        })
      }
    }
  }

  it('cùng đầu vào cho cùng bố cục (SCATTER ổn định)', () => {
    expect(layoutGroup('TOP', 'SCATTER', 5)).toEqual(layoutGroup('TOP', 'SCATTER', 5))
  })

  it('SCATTER đổi chỗ sau mỗi màn, các cách xếp khác giữ nguyên', () => {
    expect(layoutGroup('TOP', 'SCATTER', 4, 1)).not.toEqual(layoutGroup('TOP', 'SCATTER', 4, 0))
    expect(layoutGroup('TOP', 'ROW', 4, 1)).toEqual(layoutGroup('TOP', 'ROW', 4, 0))
  })

  it('ROW xếp một hàng khi vừa', () => {
    const ys = new Set(layoutGroup('MIDDLE', 'ROW', 4).map((b) => b.y))
    expect(ys.size).toBe(1)
  })
})

describe('regionBox', () => {
  it('mọi vùng nằm dưới dải HUD và trong sân khấu', () => {
    for (const region of REGIONS) {
      const b = regionBox(region)
      expect(b.y).toBeGreaterThanOrEqual(CPF_HUD_HEIGHT)
      expect(b.x).toBeGreaterThanOrEqual(0)
      expect(b.x + b.w).toBeLessThanOrEqual(CPF_STAGE_WIDTH)
      expect(b.y + b.h).toBeLessThanOrEqual(CPF_STAGE_HEIGHT)
    }
  })
})

describe('progressX', () => {
  const box = layoutGroup('BOTTOM', 'SINGLE', 1)[0]

  it('đi từ mép trái tới mép phải vùng, không vượt đích', () => {
    const area = regionBox('BOTTOM')
    expect(progressX(box, 'BOTTOM', 0, 3)).toBe(area.x)
    expect(progressX(box, 'BOTTOM', 3, 3)).toBe(area.x + area.w - box.w)
    expect(progressX(box, 'BOTTOM', 9, 3)).toBe(area.x + area.w - box.w)
  })
})

describe('fitPromptFontSize: đề bài nằm gọn trong HUD', () => {
  // Giả lập phép đo: mỗi dòng cao bằng cỡ chữ, ký tự rộng `charWidth` lần cỡ chữ.
  const fakeMeasure = (text: string, charWidth: number) => (size: number) =>
    Math.ceil((text.length * size * charWidth) / CPF_PROMPT_BOX.width) * size

  it('đề ngắn giữ cỡ lớn nhất', () => {
    const text = 'Thỏ nhặt củ cà rốt có số 3'
    expect(fitPromptFontSize(text, fakeMeasure(text, 0.6))).toBe(CPF_PROMPT_FONT_SIZES[0])
  })

  it('đề dài thu nhỏ tới cỡ đầu tiên vừa ô, và cỡ đó không vượt chiều cao ô', () => {
    const text = 'Bé hãy giúp thỏ con nhặt những củ cà rốt có số chẵn nằm ở bên trái hàng rào, nhớ đừng nhặt nhầm củ có số lẻ nhé!'
    const measure = fakeMeasure(text, 0.6)
    const size = fitPromptFontSize(text, measure)
    expect(size).toBeLessThan(CPF_PROMPT_FONT_SIZES[0])
    expect(measure(size)).toBeLessThanOrEqual(CPF_PROMPT_BOX.height)
    const bigger = CPF_PROMPT_FONT_SIZES.filter((s) => s > size)
    for (const s of bigger) expect(measure(s)).toBeGreaterThan(CPF_PROMPT_BOX.height)
  })

  it('đề 120 ký tự (giới hạn schema) toàn chữ rộng nhất tiếng Việt vẫn có cỡ chữ vừa ô', () => {
    // 0,88: bề rộng chữ đậm "m/M" của Nunito so với cỡ chữ, đo trên trình duyệt (rộng nhất trong bảng chữ tiếng Việt).
    const text = 'M'.repeat(120)
    const measure = fakeMeasure(text, 0.88)
    expect(measure(fitPromptFontSize(text, measure))).toBeLessThanOrEqual(CPF_PROMPT_BOX.height)
  })

  it('không đo được (null) thì ước lượng theo số ký tự, đề dài vẫn được thu nhỏ', () => {
    const text = 'a'.repeat(120)
    expect(fitPromptFontSize(text, () => null)).toBeLessThan(CPF_PROMPT_FONT_SIZES[0])
    expect(fitPromptFontSize('Đếm số', () => null)).toBe(CPF_PROMPT_FONT_SIZES[0])
  })
})
