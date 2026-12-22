import type { ReactNode } from 'react'
import type { Scene } from '../../games/common/sceneContext'

/**
 * Hợp đồng giữa trang chơi và khung (SPEC mục 3). Khung chỉ lo BỐ CỤC và những gì hiện quanh vùng chơi; trang chơi (bước sau) đưa vào số liệu
 * và nội dung. Khung nào không hiện một mục (ví dụ khung Bé không có đồng hồ, không có điểm) thì bỏ qua prop đó, nơi gọi không cần biết khung.
 */
export interface ShellProps {
  title: string
  /** Câu hiện tại (tính từ 1) trên tổng số câu. */
  progress: { current: number; total: number }
  /** Câu này đã làm xong: đường hành trình tiến thêm một chặng. */
  answered?: boolean
  /** Câu này vừa trả lời đúng. */
  cheer?: boolean
  /** Câu này vừa trả lời chưa đúng: linh vật động viên. Phòng thi đấu không truyền. */
  encourage?: boolean
  /** Đang tạm dừng: linh vật không gọi trẻ. */
  quiet?: boolean
  /** Linh vật nói thành tiếng. */
  voice?: boolean
  /** Điểm hiện có; chỉ khung có điểm mới hiện. */
  score?: number
  /** Số giây còn lại của câu; `null` hoặc vắng là không đếm giờ. Chỉ khung có đồng hồ mới hiện. */
  remainingSeconds?: number | null
  /** Chỗ chừa cho nhân vật theo theme (các trạng thái chào, nói, hỏi, vui, an ủi, ăn mừng làm ở bước theme). */
  mascot?: ReactNode
  /** Thanh phản hồi sau khi máy chủ chấm (isCorrect, correctAnswer). */
  feedback?: ReactNode
  /** Hiện dòng gợi ý phím tắt ở chân khung (vẫn chỉ hiện trên thiết bị có chuột). */
  showHotkeyHint?: boolean
  /** Có thì khung có nút "Tạm dừng" (chỉ khung Học sinh vẽ nút; phím Esc do trang chơi lo). */
  onPause?: () => void
  /** Nút phụ ở thanh đầu (ví dụ bật/tắt nhạc nền), đặt cạnh nút tạm dừng. */
  extraControls?: ReactNode
  /** Lớp da riêng của màn chơi (xem kenney-scene.css). */
  scene?: Scene
  /** Nhúng trong khung cố định (xem trước ở trình soạn thảo): cao bằng khung chứa và tự cuộn, thay vì cao bằng màn hình. */
  embedded?: boolean
  /** Vùng trò chơi: renderer chiếm toàn bộ phần còn lại của màn hình. */
  children?: ReactNode
}
