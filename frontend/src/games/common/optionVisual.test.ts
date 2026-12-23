import { describe, expect, it } from 'vitest'
import { burstParticle, easeOutBack, progress, wiggle } from './motion'
import { autoPicturesAllowed, colorWordOf, illustrationCount, isLargeGlyph, wordCardText, objectKindForTheme, quantityPicture, singlePicture } from './optionVisual'

describe('colorWordOf', () => {
  it.each([
    ['Red', 'red'],
    ['màu đỏ', 'red'],
    ['Xanh dương', 'blue'],
    ['xanh lá cây', 'green'],
    ['Màu vàng', 'yellow'],
    ['Green', 'green'],
  ])('"%s" là màu %s', (text, color) => {
    expect(colorWordOf(text)).toBe(color)
  })

  it.each(['quả cam chín ngọt lắm', 'Con mèo', 'cảm ơn', 'cái đèn', '5000 m', 'Con mèo đen', 'quả cam', 'Red apple', 'Con cá vàng', 'xanh'])('"%s" không phải tên màu', (text) => {
    expect(colorWordOf(text)).toBeNull()
  })
})

describe('quantityPicture', () => {
  it('"3 con vịt" vẽ 3 con vịt', () => {
    expect(quantityPicture('3 con vịt')).toEqual({ count: 3, imageUrl: '/assets/animals/duck.svg' })
  })

  it.each(['50 m', '5000 m', '3 kg', '7 m 5 cm', '12 quả táo', '0 con mèo', 'con vịt'])('"%s" không hình hóa', (text) => {
    expect(quantityPicture(text)).toBeNull()
  })
})

describe('hình tự gán không gây hiểu lầm', () => {
  it('từ ngắn có dấu không bị bỏ dấu rồi khớp nhầm vật khác ("bố" không phải con bò)', () => {
    expect(singlePicture('bố')).toBeNull()
    expect(singlePicture('ông')).toBeNull()
    expect(singlePicture('Con bò')).not.toBeNull()
  })

  it('chỉ một ô có hình thì tắt hình tự gán, đủ mọi ô thì giữ', () => {
    const odd = ['Cái thước', 'Quả táo', 'Cái bút', 'Quyển vở'].map((text) => ({ text }))
    expect(autoPicturesAllowed(odd)).toBe(false)
    expect(autoPicturesAllowed(['Con mèo', 'Con chó'].map((text) => ({ text })))).toBe(true)
    expect(autoPicturesAllowed([{ text: 'Cái thước', imageUrl: '/x.png' }, { text: 'Cái bút' }])).toBe(true)
  })
})

describe('singlePicture', () => {
  it('tên một con vật thì có hình, có số thì không', () => {
    expect(singlePicture('Con mèo')).toBe('/assets/animals/cat.svg')
    expect(singlePicture('5 con mèo')).toBeNull()
    expect(singlePicture('Số 5')).toBeNull()
  })
})

describe('objectKindForTheme', () => {
  it('đại dương là bong bóng, vũ trụ là hành tinh, còn lại bóng bay', () => {
    expect(objectKindForTheme('ocean')).toBe('bubble')
    expect(objectKindForTheme('space')).toBe('planet')
    expect(objectKindForTheme('farm')).toBe('balloon')
    expect(objectKindForTheme(undefined)).toBe('balloon')
  })
})

describe('motion', () => {
  it('easeOutBack đi từ 0 tới 1 và vượt nhẹ ở giữa', () => {
    expect(easeOutBack(0)).toBeCloseTo(0)
    expect(easeOutBack(1)).toBeCloseTo(1)
    expect(Math.max(...[0.6, 0.7, 0.8].map(easeOutBack))).toBeGreaterThan(1)
  })

  it('wiggle tắt hẳn sau thời gian hiệu ứng và không vượt biên độ', () => {
    expect(wiggle(-0.1)).toBe(0)
    expect(wiggle(0.95)).toBe(0)
    for (let t = 0; t < 0.9; t += 0.05) expect(Math.abs(wiggle(t))).toBeLessThanOrEqual(10)
  })

  it('hạt mừng mờ dần và biến mất ở cuối', () => {
    expect(burstParticle(0, 6, 0.9).opacity).toBe(0)
    expect(burstParticle(0, 6, -1).opacity).toBe(0)
    expect(progress(5, 0)).toBe(1)
  })
})

describe('illustrationCount', () => {
  it('câu đếm vẽ đủ số con theo mô tả hình khi ảnh là hình tự động của vật đó', () => {
    expect(illustrationCount('3 con vịt vàng đang bơi dưới ao', '/assets/animals/duck.svg')).toBe(3)
  })

  it('ảnh khác hình tự động, mô tả không có số hoặc thiếu ảnh thì vẽ một lần', () => {
    expect(illustrationCount('3 con vịt', '/uploads/anh-cua-co.png')).toBe(1)
    expect(illustrationCount('3 con vịt', '/media/uploads/anh-cua-co.png')).toBe(1)
    expect(illustrationCount('3 con vịt', 'https://images.pexels.com/photos/1/duck.jpeg')).toBe(1)
    expect(illustrationCount('Con vịt bơi dưới ao', '/assets/animals/duck.svg')).toBe(1)
    expect(illustrationCount(undefined, '/assets/animals/duck.svg')).toBe(1)
    expect(illustrationCount('3 con vịt', undefined)).toBe(1)
  })
})

describe('illustrationCount với hình khác hình mặc định trong danh mục', () => {
  it('"5 quả táo" vẽ đủ 5 quả dù AI chọn hình táo của bộ Fluent hoặc của kho (lỗi thật trên staging: chỉ hiện 1 quả)', () => {
    expect(illustrationCount('5 quả táo', '/assets/fruits/apple.svg')).toBe(5)
    expect(illustrationCount('5 quả táo', '/assets/fluent/food-apple.svg')).toBe(5)
    expect(illustrationCount('5 quả táo', 'https://x.supabase.co/storage/v1/object/public/game-assets/graphics/cartoon/fruits/apple/a.svg')).toBe(5)
  })
})

describe('illustrationCount khi danh từ không có trong kho từ khóa', () => {
  it('"4 chiếc bút" vẽ đủ 4 hình khi ảnh là hình trong danh mục (lỗi thật trên staging: chỉ hiện 1 cây bút)', () => {
    expect(illustrationCount('4 chiếc bút', '/assets/fluent/object-pencil.svg')).toBe(4)
    expect(illustrationCount('Bốn chiếc bút chì màu', '/assets/fluent/object-pencil.svg')).toBe(4)
  })

  it('phép tính hay mô tả không có danh từ sau số thì không đếm', () => {
    expect(illustrationCount('5 + 3 bằng mấy', '/assets/fluent/object-pencil.svg')).toBe(1)
    expect(illustrationCount('7', '/assets/fluent/object-pencil.svg')).toBe(1)
  })
})

describe('illustrationCount với thẻ số', () => {
  it('câu so sánh "6 ... 6" gắn thẻ số 6 thì vẽ một thẻ, không vẽ 6 thẻ (lỗi thật trên staging)', () => {
    expect(illustrationCount('6 bằng 6', '/assets/numbers/number-6.svg')).toBe(1)
    expect(illustrationCount('6 so với 6', 'https://x.supabase.co/storage/v1/object/public/game-assets/graphics/cartoon/numbers/6/n6.svg')).toBe(1)
  })
})

describe('isLargeGlyph', () => {
  it.each(['7', '10', '>', '<', '=', '≥', '+', '−', '×', '÷', ' > '])('"%s" là chữ số hoặc ký hiệu toán: vẽ cỡ lớn', (text) => {
    expect(isLargeGlyph(text)).toBe(true)
  })

  it.each(['', 'lớn hơn', '>>', '5 > 3', 'a', '3 quả'])('"%s" không phải một chữ số hay một ký hiệu', (text) => {
    expect(isLargeGlyph(text)).toBe(false)
  })
})

describe('illustrationCount với số lớn hơn 10', () => {
  it('câu đếm đến 20 vẽ đủ số vật để đáp án khớp hình', () => {
    const star = quantityPicture('5 ngôi sao')?.imageUrl
    expect(star).toBeTruthy()
    expect(illustrationCount('12 ngôi sao vàng', star)).toBe(12)
    expect(illustrationCount('20 ngôi sao', star)).toBe(20)
  })

  it('quá 20 thì không vẽ nhiều, và lựa chọn vẫn chỉ vẽ tối đa 10', () => {
    const star = quantityPicture('5 ngôi sao')?.imageUrl
    expect(illustrationCount('21 ngôi sao', star)).toBe(1)
    expect(quantityPicture('12 ngôi sao')).toBeNull()
  })
})

describe('quantityPicture với số viết bằng chữ', () => {
  it('"Ba con vịt" cũng vẽ 3 con như "3 con vịt" (lỗi thật ở thử nghiệm lần 5)', () => {
    expect(quantityPicture('Ba con vịt')?.count).toBe(3)
    expect(quantityPicture('Hai con vịt')?.imageUrl).toBe(quantityPicture('2 con vịt')?.imageUrl)
    expect(illustrationCount('Năm con vịt', quantityPicture('5 con vịt')?.imageUrl)).toBe(5)
  })

  it('chữ trùng nghĩa khác không bị coi là số lượng', () => {
    expect(quantityPicture('năm học mới')).toBeNull()
    expect(quantityPicture('ba mẹ')).toBeNull()
  })
})

describe('wordCardText', () => {
  it('nhận ra lựa chọn là thẻ chữ và trả lại đúng chữ cần hiện', () => {
    expect(wordCardText('Thẻ chữ bàn')).toBe('bàn')
    expect(wordCardText('thẻ chữ khăn.')).toBe('khăn')
    expect(wordCardText('Tấm thẻ chữ "cân"')).toBe('cân')
    expect(wordCardText('thẻ từ quả bóng')).toBe('quả bóng')
    expect(wordCardText('chữ sân')).toBe('sân')
  })

  it('lấy chữ trong ngoặc khi AI viết kiểu "Từ c... (cân)" (lỗi thật ở thử nghiệm lần 4)', () => {
    expect(wordCardText('Từ c... (cân)')).toBe('cân')
    expect(wordCardText('Từ kh... (khăn)')).toBe('khăn')
    expect(wordCardText('Từ c… (cân)')).toBe('cân')
    expect(wordCardText('Từ điển (nhỏ)')).toBeNull()
  })

  it('mô tả hình bình thường không phải thẻ chữ', () => {
    expect(wordCardText('Con rắn')).toBeNull()
    expect(wordCardText('Quả nhãn chín')).toBeNull()
    expect(wordCardText('Tiếng chuông reo')).toBeNull()
    expect(wordCardText('Chữ cái A')).toBeNull()
    expect(wordCardText('Từ điển')).toBeNull()
    expect(wordCardText(undefined)).toBeNull()
  })
})
