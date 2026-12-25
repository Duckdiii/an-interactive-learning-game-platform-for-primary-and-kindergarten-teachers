// Cả cụm "thầy/cô", "thầy cô" hoặc chữ "cô" đứng riêng (trừ "cô giáo" là nội dung), để đổi hai lần không lặp chữ.
const CO = /(?<![\p{L}\p{M}])(?:thầy[ /])?cô(?![\p{L}\p{M}])(?!\s+giáo)/giu

/** Đổi xưng hô trong chuỗi, hoặc trong cả một nhóm chuỗi của viText. Chỉ dùng cho chữ của hệ thống, không dùng cho nội dung giáo viên nhập. */
export function addressed<T>(value: T, honorific: string): T {
  if (typeof value === 'string') {
    return value.replace(CO, (match) =>
      (match[0] === match[0].toLocaleUpperCase('vi-VN') ? honorific[0].toLocaleUpperCase('vi-VN') + honorific.slice(1) : honorific)) as T
  }
  if (Array.isArray(value)) return value.map((item) => addressed(item, honorific)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, addressed(item, honorific)])) as T
  }
  return value
}
