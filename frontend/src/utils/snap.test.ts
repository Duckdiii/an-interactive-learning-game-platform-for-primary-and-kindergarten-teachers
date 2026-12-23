import { expect, it } from 'vitest'
import { nearestWithin } from './snap'

const boxes = [{ x: 0, y: 0, width: 100, height: 100 }, { x: 160, y: 0, width: 100, height: 100 }]
const at = (x: number, y: number) => nearestWithin(x, y, boxes, (box) => box)

it('pulls a near miss into the closest box and leaves a far miss alone', () => {
  expect(at(50, 50)).toBe(boxes[0])
  expect(at(140, 50)).toBe(boxes[1])
  expect(at(115, 50)).toBe(boxes[0])
  expect(at(50, 200)).toBeUndefined()
})
