const VIETNAMESE_LETTER = /[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/i

const NOT_IN_ENGLISH = /[ăâđêôơưảãạằẳẵắặầẩẫấậẻẽẹềểễếệỉĩịỏõọồổỗốộờởỡớợủũụừửữứựỷỹỵ]/i
const QUOTED = /(?<!\p{L})['‘"“][^'’"”]*['’"”](?!\p{L})/gu

/**
 * Game môn Tiếng Anh vẫn có câu tiếng Việt; giọng tiếng Anh đọc câu đó thì nghe không ra. Cùng quy tắc với
 * `SpeechLanguage` ở backend.
 */
export function isVietnameseText(text: string): boolean {
  const normalized = text.normalize('NFC')
  const unquoted = normalized.replace(QUOTED, ' ')
  const sentence = unquoted.trim() ? unquoted : normalized
  const words = sentence.split(/[^\p{L}]+/u).filter(Boolean)
  const marked = words.filter((word) => VIETNAMESE_LETTER.test(word)).length
  return NOT_IN_ENGLISH.test(sentence) && marked * 4 >= words.length
}

export const speechLangFor = (text: string, lang: string) => (lang.startsWith('en') && isVietnameseText(text) ? 'vi-VN' : lang)

/** Giọng trình duyệt đọc tiếng Anh chậm lại cho bé nghe rõ; tiếng Việt giữ tốc độ mặc định. */
export const speechRateFor = (lang: string) => (lang.startsWith('en') ? 0.85 : 1)
