/** Khoảng hút (px): thả hụt ô một chút vẫn vào ô, vì tay trẻ chưa chính xác. */
export const SNAP_MARGIN = 48

interface Box { x: number; y: number; width: number; height: number }

/** Phần tử có khung chứa điểm thả hoặc gần nhất trong khoảng hút; không có thì `undefined`. */
export function nearestWithin<T>(x: number, y: number, items: readonly T[], boxOf: (item: T) => Box, margin = SNAP_MARGIN): T | undefined {
  let best: T | undefined
  let bestDistance = Infinity
  for (const item of items) {
    const box = boxOf(item)
    const distance = Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height))
    if (distance <= margin && distance < bestDistance) {
      best = item
      bestDistance = distance
    }
  }
  return best
}
