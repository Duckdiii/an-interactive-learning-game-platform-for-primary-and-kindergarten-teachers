export function normalizeWord(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
}

export function isWordMatch(submitted: string, correct: string): boolean {
  return normalizeWord(submitted) === normalizeWord(correct)
}

/** Vị trí ô đầu tiên của mỗi tiếng từ tiếng thứ hai trở đi ("bác sĩ" -> {3}). */
export function wordStarts(lengths: ReadonlyArray<number>): Set<number> {
  let next = 0
  return new Set(lengths.slice(0, -1).map((length) => (next += length)))
}

/** Chèn lại khoảng trắng giữa các tiếng vào chuỗi chữ đã xếp. */
export function spaceWords(word: string, starts: ReadonlySet<number>): string {
  return [...word].map((letter, index) => (starts.has(index) ? ` ${letter}` : letter)).join('')
}
