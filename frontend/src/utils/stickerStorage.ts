// Bộ sưu tập sticker của máy này (học sinh không có tài khoản). Chỉ lưu mã sticker và mã lượt chơi, không có thông tin trẻ.
const STORAGE_KEY = 'aigame_stickers_v1'
/** Số lượt chơi gần nhất còn nhớ, để tải lại trang không mở được thêm trứng. */
const REMEMBERED_PLAYS = 30

export interface Reward {
  stickerId: string
  isNew: boolean
}

interface StickerStore {
  owned: string[]
  opened: [playKey: string, reward: Reward][]
}

// Ghi không được (bị chặn hoặc đầy) thì dùng bản trong bộ nhớ trang cho tới khi tải lại.
let unsaved: StickerStore | null = null

const isText = (value: unknown): value is string => typeof value === 'string'
const isOpened = (entry: unknown): entry is StickerStore['opened'][number] =>
  Array.isArray(entry) && isText(entry[0]) && isText((entry[1] as Partial<Reward> | null)?.stickerId)

function load(): StickerStore {
  if (unsaved) return unsaved

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { owned: [], opened: [] }
    const stored = JSON.parse(raw) as Partial<StickerStore>
    return { owned: Array.isArray(stored.owned) ? stored.owned.filter(isText) : [], opened: Array.isArray(stored.opened) ? stored.opened.filter(isOpened) : [] }
  } catch {
    return { owned: [], opened: [] }
  }
}

export const ownedStickers = (): string[] => load().owned

export const openedReward = (playKey: string): Reward | null => load().opened.find(([key]) => key === playKey)?.[1] ?? null

/** Mỗi lượt chơi một quả trứng: ưu tiên sticker chưa có, đủ bộ rồi thì ra ngẫu nhiên. */
export function openEgg(playKey: string, stickerIds: readonly string[]): Reward {
  const store = load()
  const existing = store.opened.find(([key]) => key === playKey)?.[1]
  if (existing) return existing

  const missing = stickerIds.filter((id) => !store.owned.includes(id))
  const pool = missing.length > 0 ? missing : stickerIds
  const reward = { stickerId: pool[Math.floor(Math.random() * pool.length)], isNew: missing.length > 0 }

  const next: StickerStore = {
    owned: reward.isNew ? [...store.owned, reward.stickerId] : store.owned,
    opened: [...store.opened, [playKey, reward] as StickerStore['opened'][number]].slice(-REMEMBERED_PLAYS),
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    unsaved = null
  } catch {
    unsaved = next
  }

  return reward
}
