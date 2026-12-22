// Hình là emoji có sẵn của máy: không thêm file, không vướng bản quyền.
export const STICKERS = [
  { id: 'cat', icon: '🐱', name: 'Mèo con' },
  { id: 'dog', icon: '🐶', name: 'Cún con' },
  { id: 'rabbit', icon: '🐰', name: 'Thỏ trắng' },
  { id: 'panda', icon: '🐼', name: 'Gấu trúc' },
  { id: 'lion', icon: '🦁', name: 'Sư tử' },
  { id: 'elephant', icon: '🐘', name: 'Voi con' },
  { id: 'monkey', icon: '🐵', name: 'Khỉ con' },
  { id: 'frog', icon: '🐸', name: 'Ếch xanh' },
  { id: 'penguin', icon: '🐧', name: 'Chim cánh cụt' },
  { id: 'owl', icon: '🦉', name: 'Cú mèo' },
  { id: 'butterfly', icon: '🦋', name: 'Bươm bướm' },
  { id: 'bee', icon: '🐝', name: 'Ong vàng' },
  { id: 'turtle', icon: '🐢', name: 'Rùa con' },
  { id: 'fish', icon: '🐠', name: 'Cá nhiệt đới' },
  { id: 'whale', icon: '🐳', name: 'Cá voi' },
  { id: 'dinosaur', icon: '🦕', name: 'Khủng long' },
  { id: 'unicorn', icon: '🦄', name: 'Ngựa một sừng' },
  { id: 'rocket', icon: '🚀', name: 'Tên lửa' },
  { id: 'rainbow', icon: '🌈', name: 'Cầu vồng' },
  { id: 'star', icon: '🌟', name: 'Ngôi sao' },
  { id: 'sunflower', icon: '🌻', name: 'Hoa hướng dương' },
  { id: 'strawberry', icon: '🍓', name: 'Dâu tây' },
  { id: 'balloon', icon: '🎈', name: 'Bóng bay' },
  { id: 'crown', icon: '👑', name: 'Vương miện' },
] as const

export const STICKER_IDS: readonly string[] = STICKERS.map((sticker) => sticker.id)
