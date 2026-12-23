import type { GameUnderstanding } from '../types/understanding.types'
import { IDEA_MAX_LENGTH, IDEA_MIN_LENGTH } from './generateRequest'

// Cùng quy tắc với backend (TeacherPassage.java).
const PASSAGES = [
  /«([^»]*)»/g,
  /"([^"]*)"|“([^”]*)”/g,
  /(?:(?<![^\n])\s*đoạn văn|đoạn văn (?:cho sẵn|sau(?: đây)?|dưới đây|giữ nguyên))[^:\n]{0,40}:\s*([\s\S]{40,}?)(?:\n\s*\n|$)/gi,
]

/** Đoạn văn từ hai câu trở lên, trong ngoặc kép hoặc sau nhãn "đoạn văn cho sẵn:". */
export function teacherPassage(text: string): string | null {
  const normalized = text.normalize('NFC')
  for (const pattern of PASSAGES) {
    for (const match of normalized.matchAll(pattern)) {
      const found = (match[1] ?? match[2] ?? '').trim()
      if (found.length >= 40 && /[.!?…][\s\S]+[.!?…]/.test(found)) return found
    }
  }
  return null
}

/** "Khác loại" chơi bằng hình khi là mầm non hoặc giáo viên đòi hình; không đủ hình thì backend báo lỗi rõ. */
export function oddOneOutModeFor(gradeLevel: string, teacherText: string): 'TEXT' | 'IMAGE' {
  // Chỉ nhận lời đòi hình rõ ràng: "hình tròn", "tình hình", "không cần hình" không tính.
  const asksPictures = /(?<!không (?:cần |dùng |kèm )?)(?<![\p{L}\p{M}])(có|bằng|kèm|thêm|chọn) (hình ảnh|hình(?! (?:tròn|vuông|tam|chữ|học|thành|thức))|ảnh|tranh(?! cãi))(?![\p{L}\p{M}])/iu
    .test(teacherText.normalize('NFC'))
  return gradeLevel === 'KINDERGARTEN' || asksPictures ? 'IMAGE' : 'TEXT'
}

/**
 * Ghép thẻ giáo viên đã xác nhận thành `idea` cho `POST /games/generate` (contract của endpoint đó không đổi). Thẻ trống quá thì dùng lại mô tả
 * ban đầu để không gửi ý tưởng dưới 10 ký tự.
 */
export function composeIdea(card: GameUnderstanding, originalIdea: string, teacherText = originalIdea): string {
  const passage = teacherPassage(teacherText)
  // Lượt nói sau thắng lượt trước; "4 cặp mỗi màn" và "mỗi màn 4 cặp" không phải tổng số.
  const amount = teacherText.normalize('NFC').toLowerCase()
    .replace(/mỗi\s+(câu|màn|nhóm|thùng|giỏ|hộp|rổ|cột)(\s+(đúng|có|gồm|chứa))?(\s+\d{1,3}\s*(cặp|đồ vật|con vật|vật|món))?/g, ' mỗi ')
    .replace(/\d{1,3}\s*(cặp|đồ vật|con vật|vật|món)\s+(trên |trong )?mỗi/g, ' ')
    .match(/\d{1,3}\s*(cặp|đồ vật|con vật|vật|món)(?![\p{L}\p{M}])/gu)?.at(-1)
  // Lời dặn phải đi nguyên sang bước sinh game (cùng quy tắc không hình với TeacherWishes.java).
  const said = teacherText.normalize('NFC').toLowerCase()
  const noPictures = /(?<![\p{L}\p{M}])(?:không|đừng|ko) (?:cần |dùng |kèm |chèn |thêm )?(?:tranh ảnh|hình ảnh|hình|ảnh|tranh)(?=\s*(?:$|[.,;:!?)\n»]|(?:nào|gì|nhé|nha|đâu|vẽ|minh họa|minh hoạ|trang trí|trên|trong)(?![\p{L}\p{M}])))/u.test(said)
  const explain = card.gameType === 'QUIZ' && /(?<!(?:không|đừng|ko)[^.,;\n]{0,15})giải thích/u.test(said)
  const lines = [
    card.learningGoal && `Mục tiêu: ${card.learningGoal}`,
    card.childAction && `Trẻ sẽ: ${card.childAction}`,
    // Thẻ chỉ giữ mỗi mục nội dung ngắn: đoạn văn giáo viên chép vào phải đi nguyên văn sang bước sinh game.
    passage && `Đoạn văn giữ nguyên: «${passage}»`,
    card.content.length > 0 && `Nội dung: ${card.content.join('; ')}`,
    amount && `Số lượng: ${amount}`,
    noPictures && 'Không dùng hình ảnh.',
    explain && 'Giải thích ngắn sau mỗi câu.',
    card.setting && `Bối cảnh: ${card.setting}`,
    card.unsupported.length > 0 && `Làm thay phần chưa hỗ trợ: ${card.unsupported.map((item) => item.fallback).join('; ')}`,
  ].filter((line): line is string => Boolean(line && line.trim()))
  const idea = lines.join('\n').slice(0, IDEA_MAX_LENGTH)

  return idea.trim().length >= IDEA_MIN_LENGTH ? idea : originalIdea.trim().slice(0, IDEA_MAX_LENGTH)
}
