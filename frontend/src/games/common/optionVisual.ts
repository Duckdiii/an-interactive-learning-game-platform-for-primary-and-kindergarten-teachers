// Hình hóa nội dung lựa chọn mà không đổi contract DSL: đọc chữ đáp án để biết nên vẽ vật gì (hàm thuần, có test).
import type { PresentationCarrier } from '../../types/game-dsl.types'
import { findCatalogItemsInText, normalizeKeyword } from '../../utils/assetResolver'
import type { ColorWord } from './palette'

/** Vật đại diện cho lựa chọn theo thế giới game: bóng bay (mặc định), bong bóng nước (đại dương), hành tinh (vũ trụ). */
export type OptionObjectKind = PresentationCarrier

export function objectKindForTheme(themeId: string | undefined): OptionObjectKind {
  if (themeId === 'ocean') return 'bubble'
  if (themeId === 'space' || themeId === 'owl') return 'planet'
  return 'balloon'
}

// Giữ dấu khi so (không dùng normalizeKeyword): bỏ dấu thì "cam" (màu) lẫn với "cảm", "đen" với "đèn".
const COLOR_WORDS: ReadonlyArray<[readonly string[], ColorWord]> = [
  [['xanh dương', 'xanh da trời', 'xanh nước biển', 'blue'], 'blue'],
  [['xanh lá cây', 'xanh lá', 'green'], 'green'],
  [['đỏ', 'red'], 'red'],
  [['vàng', 'yellow'], 'yellow'],
  [['cam', 'orange'], 'orange'],
  [['tím', 'purple', 'violet'], 'purple'],
  [['hồng', 'pink'], 'pink'],
  [['nâu', 'brown'], 'brown'],
  [['đen', 'black'], 'black'],
  [['trắng', 'white'], 'white'],
]

/**
 * Lựa chọn CHỈ là tên một màu ("Red", "màu đỏ", "Màu sắc: vàng") thì trả màu đó để tô vật, thay vì chỉ ghi chữ (trẻ mầm non chưa đọc được).
 * Có thêm chữ khác ("Con mèo đen", "quả cam", "Red apple") thì không tính: đó là tên vật, tô theo màu sẽ gây hiểu nhầm.
 * "xanh" đứng riêng bỏ qua vì không rõ xanh lá hay xanh dương.
 */
export function colorWordOf(text: string): ColorWord | null {
  const normalized = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(màu sắc|màu|the colou?r|colou?r)\s+/u, '')
  return COLOR_WORDS.find(([words]) => words.includes(normalized))?.[1] ?? null
}

/** AI đôi khi viết "Ba con vịt" thay vì "3 con vịt". */
const NUMBER_WORDS: Record<string, number> = { một: 1, hai: 2, ba: 3, bốn: 4, năm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9, mười: 10 }

/** Số lượng tối đa vẽ thành hình trong một lựa chọn (nhiều hơn thì chật ô và trẻ khó đếm). */
export const MAX_PICTURE_COUNT = 10

/** Số lượng tối đa vẽ ở ảnh minh họa câu hỏi: ô lớn, lưới xếp đều, đủ cho câu đếm trong phạm vi 20. */
export const MAX_ILLUSTRATION_COUNT = 20

/**
 * "3 con vịt", "5 quả táo" → vẽ 3 con vịt, 5 quả táo để trẻ đếm. Chỉ nhận khi danh từ khớp một hình trong kho theo từ khóa
 * (không nhận chữ cái lẻ hay đơn vị đo: "50 m", "3 kg" bỏ qua). Trả `null` khi không hình hóa được.
 */
export function quantityPicture(text: string, maxCount = MAX_PICTURE_COUNT): { count: number; imageUrl: string } | null {
  const match = text.normalize('NFC').trim().match(/^(\d{1,2}|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s+(.+)$/iu)
  if (!match) return null
  const said = match[1].toLowerCase()
  const count = /^\d/.test(said) ? Number(said) : NUMBER_WORDS[said]
  if (!(count >= 1 && count <= maxCount)) return null
  const item = findCatalogItemsInText(match[2]).find((candidate) => candidate.category !== 'numbers')
  return item ? { count, imageUrl: item.url } : null
}

/**
 * Hình lấy từ danh mục hình của hệ thống: thư mục `/assets/...` của web, hoặc kho Supabase (đường dẫn có `/graphics/`).
 * Ảnh giáo viên tải lên (`/media/uploads/...`) hay ảnh Pexels thì không phải.
 */
function isCatalogImage(imageUrl: string): boolean {
  const path = imageUrl.split(/[?#]/)[0]
  return path.startsWith('/assets/') || path.includes('/graphics/')
}

/** Thẻ số 0-10 của danh mục (`/assets/numbers/` hoặc `.../numbers/` trong kho): là chữ số, không phải vật để đếm. */
function isNumberCard(imageUrl: string): boolean {
  return imageUrl.split(/[?#]/)[0].includes('/numbers/')
}

/** Đáp án chỉ là chữ số hoặc một ký hiệu toán (> < = + − × ÷): vẽ cỡ lớn như chữ số để trẻ nhìn rõ. */
export function isLargeGlyph(text: string): boolean {
  return /^(?:\d+|[<>=≤≥+\-−×÷])$/u.test(text.trim())
}

/**
 * Số hình cần vẽ cho ảnh minh họa câu hỏi: mô tả "3 con vịt vàng…" mà ảnh là hình trong danh mục của hệ thống thì vẽ 3 con
 * để trẻ đếm được. Một vật có thể có nhiều hình trong danh mục (bộ openmoji, Fluent, kho) và AI chọn hình nào cũng được,
 * nên không so đúng từng đường dẫn hay danh từ. Ảnh giáo viên tải lên hoặc ảnh Pexels, hoặc mô tả không bắt đầu bằng số thì vẽ một lần.
 * shortcut: không kiểm hình đã chọn có đúng vật trong mô tả không (giáo viên đổi sang hình vật khác trong danh mục vẫn vẽ N bản), khi nào cần thì đưa nhãn hình vào đây.
 */
export function illustrationCount(visualPrompt: string | undefined, imageUrl: string | undefined): number {
  if (!visualPrompt || !imageUrl) return 1
  // Danh từ đi sau số không cần có trong kho từ khóa ("4 chiếc bút" không chứa "bút chì"); phải bắt đầu bằng chữ để "5 + 3" không bị đếm.
  const match = visualPrompt.normalize('NFC').trim().match(/^(\d{1,2}|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s+\p{L}/iu)
  // Câu so sánh "6 ... 6" có thể gắn thẻ số làm hình: thẻ số không bao giờ vẽ nhiều bản.
  if (!match || !isCatalogImage(imageUrl) || isNumberCard(imageUrl)) return 1
  const said = match[1].toLowerCase()
  const count = /^\d/.test(said) ? Number(said) : NUMBER_WORDS[said]
  return count >= 1 && count <= MAX_ILLUSTRATION_COUNT ? count : 1
}

/**
 * Lựa chọn là một tấm thẻ chữ ("Thẻ chữ bàn", "thẻ từ quả bóng", hoặc "chữ khăn" với đúng một từ): trả lại chữ cần hiện;
 * không phải thì null. Thẻ chữ phải hiện đúng chữ, không được thay bằng một hình đoán theo từ khóa. Không nhận "Tiếng chuông
 * reo", "Chữ cái A", "Từ điển": đó là mô tả hình/âm thanh, không phải thẻ chữ.
 */
export function wordCardText(visualPrompt: string | undefined): string | null {
  const text = visualPrompt?.normalize('NFC').trim() ?? ''
  const clean = (word: string) => word.replace(/^["'“”]|["'“”.]$/gu, '').trim() || null
  const card = text.match(/^(?:tấm\s+)?thẻ\s+(?:chữ|từ|tiếng)\s+(.+)$/iu)
  if (card) return clean(card[1])
  // AI hay viết "Từ c... (cân)": chữ cần hiện nằm trong ngoặc.
  const glossed = text.match(/^từ\s+\p{L}+(?:\.{3}|…)\s*\((\p{L}+)\)$/iu)
  if (glossed) return glossed[1]
  const bare = text.match(/^chữ\s+(["'“]?[\p{L}]+["'”.]?)$/iu)
  return bare && bare[1].toLowerCase() !== 'cái' ? clean(bare[1]) : null
}

/**
 * Từ ngắn có dấu ("bố", "ông", "mẹ") bỏ dấu thì trùng âm với tên vật khác ("bò", "ong"): chỉ nhận hình khi tên có dấu của
 * hình chứa đúng từ đó. Chữ không dấu hoặc cụm nhiều chữ vẫn khớp như trước.
 */
function accentSafe(text: string, itemName: string): boolean {
  const word = text.trim().toLowerCase().normalize('NFC')
  if (word.includes(' ') || word === normalizeKeyword(word) || normalizeKeyword(word).length > 3) return true
  return itemName.toLowerCase().normalize('NFC').split(/\s+/).includes(word)
}

/** Một hình minh họa cho lựa chọn chỉ có tên vật ("Con mèo", "apple"), không kèm số. */
export function singlePicture(text: string): string | null {
  if (/\d/.test(text) || text.trim().split(/\s+/).length > 4) return null
  return findCatalogItemsInText(text).find((candidate) => candidate.category !== 'numbers' && accentSafe(text, candidate.name))?.url ?? null
}

/**
 * Lựa chọn có hình tự gán theo chữ chỉ hiện khi MỌI lựa chọn đều có hình (hoặc là câu về màu). Chỉ một ô có hình thì hình
 * thành manh mối lộ đáp án ("Tìm khác loại": ô duy nhất có hình là ô khác loại). Hình giáo viên tự đặt (imageUrl) thì giữ nguyên.
 */
export function autoPicturesAllowed(options: ReadonlyArray<{ text: string; imageUrl?: string }>): boolean {
  if (options.some((option) => option.imageUrl)) return true
  return options.every((option) => colorWordOf(option.text) !== null || quantityPicture(option.text) !== null || singlePicture(option.text) !== null)
}
