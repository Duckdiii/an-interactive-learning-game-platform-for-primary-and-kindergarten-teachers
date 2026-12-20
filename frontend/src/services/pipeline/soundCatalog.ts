// Danh mục âm thanh có sẵn của hệ thống: MỌI tiếng game phát bằng đường dẫn cố định (phản hồi đúng/sai, tiếng vật, nhạc nền) khai báo ở đây,
// không rải trong renderer. Thêm hoặc đổi một tiếng chỉ sửa danh sách này; soundCatalog.test.ts kiểm mọi đường dẫn có file thật trong public/.
// Đường dẫn là đường dẫn gốc dưới public/ (audioSource() đổi sang kho Supabase theo môi trường). Nguồn và giấy phép: public/assets/LICENSES.md.
// Giọng đọc câu hỏi KHÔNG nằm đây: backend sinh bằng TTS và gắn audioUrl cho từng câu.

export type SoundRole =
  /** Âm phản hồi và âm thao tác chung của mọi game. */
  | 'feedback'
  /** Tiếng vật thật phát khi trẻ chạm, bắt hoặc thả vật; khóa là assetId của CPF. */
  | 'object-sound'
  /** Nhạc nền; khóa là musicId của CPF. */
  | 'music'

export interface SoundEntry {
  role: SoundRole
  key: string
  path: string
}

const feedback = (key: string, path: string): SoundEntry => ({ role: 'feedback', key, path })
const objectSound = (key: string, file: string): SoundEntry => ({ role: 'object-sound', key, path: `/assets/sfx/objects/object-${file}` })
const music = (key: string, file: string): SoundEntry => ({ role: 'music', key, path: `/assets/music/${file}` })

export const SOUND_ENTRIES: readonly SoundEntry[] = [
  // Âm ngắn của phần chơi (frontend/public/sounds). "Nhẹ nhàng khi sai": không có âm phạt (canvas-engine.md).
  feedback('correct', '/sounds/correct.wav'),
  feedback('pair-matched', '/sounds/pair-matched.wav'),
  // Tiếng thao tác trong game vườn cây (kéo thả, lật thẻ, hết bài).
  feedback('orchard-paper', '/sounds/orchard/paper.wav'),
  feedback('orchard-basket', '/sounds/orchard/basket.wav'),
  feedback('orchard-wood', '/sounds/orchard/wood.wav'),
  feedback('orchard-retry', '/sounds/orchard/retry.wav'),
  feedback('orchard-finish', '/sounds/orchard/finish.wav'),
  // Lời khen/động viên thu sẵn, phát cùng lời đọc đáp án.
  feedback('answer-correct', '/sounds/feedback/correct.mp3'),
  feedback('answer-try-again', '/sounds/feedback/try-again.mp3'),
  // Mẫu Kenney "Interface Sounds" (CC0) cho SoundBus.
  feedback('sample-pop', '/assets/sfx/kenney/tap.ogg'),
  feedback('sample-correct', '/assets/sfx/kenney/correct.ogg'),
  feedback('sample-wrong', '/assets/sfx/kenney/try-again.ogg'),
  feedback('sample-sling', '/assets/sfx/kenney/swoosh.ogg'),
  feedback('sample-fanfare', '/assets/sfx/kenney/finish.ogg'),

  // Tiếng vật thật (CC0/Public Domain). Vật không có tiếng rõ ràng (cá sấu, cá heo, đồ vật...) thì không có mục: im.
  objectSound('animal.cat', 'cat.mp3'),
  objectSound('animal.dog', 'dog.mp3'),
  objectSound('animal.duck', 'duck.mp3'),
  objectSound('animal.bird', 'bird.mp3'),
  objectSound('animal.frog', 'frog.mp3'),
  objectSound('animal.bee', 'bee.mp3'),
  objectSound('animal.owl', 'owl.mp3'),
  objectSound('animal.parrot', 'parrot.mp3'),
  objectSound('animal.penguin', 'penguin.ogg'),
  objectSound('farm.chicken', 'chicken.mp3'),
  objectSound('farm.cow', 'cow.mp3'),
  objectSound('farm.pig', 'pig.mp3'),
  objectSound('farm.sheep', 'sheep.mp3'),
  objectSound('farm.horse', 'horse.mp3'),
  objectSound('farm.goat', 'goat.mp3'),
  objectSound('jungle.elephant', 'elephant.ogg'),
  objectSound('jungle.monkey', 'monkey.mp3'),
  objectSound('jungle.tiger', 'tiger.mp3'),
  objectSound('jungle.lion', 'lion.ogg'),
  objectSound('jungle.snake', 'snake.mp3'),
  objectSound('sea.whale', 'whale.ogg'),
  objectSound('vehicle.bus', 'bus.mp3'),
  objectSound('vehicle.truck', 'truck.mp3'),
  objectSound('vehicle.motorcycle', 'motorcycle.mp3'),
  objectSound('vehicle.bicycle', 'bicycle.mp3'),
  objectSound('vehicle.airplane', 'airplane.mp3'),
  objectSound('vehicle.train', 'train.mp3'),
  objectSound('vehicle.ship', 'ship.mp3'),
  objectSound('vehicle.helicopter', 'helicopter.mp3'),
  objectSound('vehicle.tractor', 'tractor.mp3'),
  objectSound('space.rocket', 'rocket.mp3'),
  objectSound('space.ufo', 'ufo.ogg'),

  // Nhạc nền CC0 (OpenGameArt).
  music('music.happy', 'music-happy.mp3'),
  music('music.cute', 'music-cute.ogg'),
  music('music.calm', 'music-calm.ogg'),
  music('music.playful', 'music-playful.ogg'),
  music('music.energetic', 'music-energetic.ogg'),
]

/** Nhạc nền mặc định theo nền của game (khi game không chọn musicId; AI không sinh musicId). Giá trị là khóa role music. */
export const MUSIC_BY_BACKGROUND: Readonly<Record<string, string>> = {
  'bg.farm': 'music.cute',
  'bg.ocean': 'music.calm',
  'bg.jungle': 'music.playful',
  'bg.space': 'music.calm',
  'bg.road': 'music.energetic',
  'bg.river': 'music.happy',
  'bg.classroom': 'music.calm',
  'bg.schoolyard': 'music.playful',
  'bg.village_market': 'music.cute',
}

const BY_ROLE_AND_KEY = new Map(SOUND_ENTRIES.map((entry) => [`${entry.role}:${entry.key}`, entry.path]))

/** Đường dẫn của một tiếng, hoặc null khi không có mục (vật không có tiếng thì im). */
export function soundPath(role: SoundRole, key: string | undefined): string | null {
  return (key && BY_ROLE_AND_KEY.get(`${role}:${key}`)) || null
}

/** Các mục của một role, giữ thứ tự khai báo. */
export function soundEntries(role: SoundRole): readonly SoundEntry[] {
  return SOUND_ENTRIES.filter((entry) => entry.role === role)
}

/** Đường dẫn âm phản hồi; khóa sai là lỗi lập trình nên ném lỗi thay vì im lặng. */
export function feedbackSound(key: string): string {
  const path = soundPath('feedback', key)
  if (!path) throw new Error(`Không có âm phản hồi "${key}" trong soundCatalog`)
  return path
}
