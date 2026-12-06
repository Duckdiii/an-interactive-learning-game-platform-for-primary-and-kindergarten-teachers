import chalkUrl from '../../assets/classroom/chalk.svg'
import corkUrl from '../../assets/classroom/cork.svg'
import woodUrl from '../../assets/classroom/wood.svg'

// Hình nền lát lặp, xuất từ Figma "Dashboard bảng lớp"; màu nền đặt kèm để chữ vẫn đọc được khi ảnh chưa tải.
export const chalkStyle = { backgroundColor: 'var(--color-chalkboard)', backgroundImage: `url(${chalkUrl})` }
export const corkStyle = { backgroundColor: 'var(--color-cork)', backgroundImage: `url(${corkUrl})` }
export const woodStyle = { backgroundColor: 'var(--color-wood)', backgroundImage: `url(${woodUrl})` }
