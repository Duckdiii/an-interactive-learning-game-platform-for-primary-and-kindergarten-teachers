// Vị trí trên bản đồ hành trình (trang Kết quả F8), theo bản vẽ Figma "F8 Kết quả – Hành trình". Đơn vị là toạ độ
// viewBox của SVG (rộng 760); SVG tự co giãn theo khung. Mỗi hàng 4 trạm, hàng chẵn đi trái → phải, hàng lẻ đi ngược
// lại, hai hàng nối bằng khúc quành chữ U (có cầu qua sông).

export const MAP_WIDTH = 760
export const PER_ROW = 4

const COLUMNS = [150, 310, 470, 630]
const FIRST_ROW_Y = 236
const ROW_GAP = 190
const BOTTOM_SPACE = 94
const START_X = 55
const FINISH_GAP = 80
// Điểm điều khiển của khúc quành nằm ngoài cột cuối bao xa; đỉnh khúc quành cách cột cuối 3/4 khoảng này.
const TURN_REACH = 118
// Sông chảy ngang giữa hai hàng, cách hàng trên bấy nhiêu (bản vẽ: hàng 236, sông 287).
const RIVER_OFFSET = 51

export interface Point {
  x: number
  y: number
}

export interface JourneyLayout {
  width: number
  height: number
  // Chân cột biển của từng trạm, theo thứ tự câu.
  stations: Point[]
  start: Point
  finish: Point
  // Đường mòn (thuộc tính `d` của SVG path).
  path: string
  // Chỗ đường mòn qua sông giữa hai hàng liền nhau (đặt cầu).
  crossings: Point[]
}

const rowY = (row: number) => FIRST_ROW_Y + row * ROW_GAP

export function journeyLayout(count: number): JourneyLayout {
  const total = Math.max(1, Math.floor(count))
  const rows = Math.ceil(total / PER_ROW)
  const stations = Array.from({ length: total }, (_, index) => {
    const row = Math.floor(index / PER_ROW)
    const column = index % PER_ROW

    return { x: row % 2 === 0 ? COLUMNS[column] : COLUMNS[PER_ROW - 1 - column], y: rowY(row) }
  })

  const lastRow = rows - 1
  const last = stations[stations.length - 1]
  const finish = { x: lastRow % 2 === 0 ? last.x + FINISH_GAP : last.x - FINISH_GAP, y: last.y }
  const start = { x: START_X, y: rowY(0) }

  const segments = [`M ${start.x} ${start.y}`]
  const crossings: Point[] = []
  for (let row = 0; row < lastRow; row += 1) {
    const forward = row % 2 === 0
    const edge = forward ? COLUMNS[PER_ROW - 1] : COLUMNS[0]
    const reach = forward ? edge + TURN_REACH : edge - TURN_REACH
    const [y, nextY] = [rowY(row), rowY(row + 1)]
    segments.push(`L ${edge} ${y}`, `C ${reach} ${y} ${reach} ${nextY} ${edge} ${nextY}`)
    crossings.push({ x: edge + (reach - edge) * 0.75, y: y + RIVER_OFFSET })
  }
  segments.push(`L ${finish.x} ${finish.y}`)

  return {
    width: MAP_WIDTH,
    height: rowY(lastRow) + BOTTOM_SPACE,
    stations,
    start,
    finish,
    path: segments.join(' '),
    crossings,
  }
}
