import chalkUrl from '../../assets/classroom/chalk.svg'
import corkUrl from '../../assets/classroom/cork.svg'
import woodUrl from '../../assets/classroom/wood.svg'

// Hình nền lát lặp, xuất từ Figma "Dashboard bảng lớp"; màu nền đặt kèm để chữ vẫn đọc được khi ảnh chưa tải.
export const chalkStyle = { backgroundColor: 'var(--color-chalkboard)', backgroundImage: `url(${chalkUrl})` }
export const corkStyle = { backgroundColor: 'var(--color-cork)', backgroundImage: `url(${corkUrl})` }
export const woodStyle = { backgroundColor: 'var(--color-wood)', backgroundImage: `url(${woodUrl})` }

// Hình vector xuất từ Figma "Trang chủ giáo viên - lớp học".
export const classroomArt = (name: string) => `/images/classroom/${name}.svg`

// Khung gỗ cắt 9 mảnh từ hình bảng ghim (gờ gỗ rộng 32px trong file gốc) nên co theo nội dung mà góc không méo.
export const frameStyle = {
  borderStyle: 'solid',
  borderWidth: 'clamp(0.75rem, 3vw, 1.5rem)',
  borderImage: `url(${classroomArt('pin-board')}) 32 stretch`,
  backgroundClip: 'padding-box',
}
