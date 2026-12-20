// Đo ngưỡng vector: nhúng khái niệm (đúng sourceText như PgConceptVectorIndex) và câu hỏi mẫu bằng Gemini, quét ngưỡng. Không in khóa.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
const KEY = process.env.GEMINI_API_KEY
if (!KEY) throw new Error('Thiếu GEMINI_API_KEY (chạy với --env-file=backend/.env)')
const dir = 'backend/src/main/resources/assets/concepts'
const concepts = []
for (const f of readdirSync(dir)) for (const c of JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).concepts ?? []) if (c.assets?.length) concepts.push(c)
const text = (c) => (c.synonyms?.length ? `${c.labelVi}; ${c.synonyms.join('; ')}` : c.labelVi)
const ids = new Set(concepts.map((c) => c.id))

const POS = {
  'chú chó con đang sủa': 'animal.dog', 'con mèo kêu meo meo': 'animal.cat', 'con vật có vòi dài': 'animal.elephant', 'chúa sơn lâm': 'animal.lion',
  'con vật kêu ộp ộp ở ao': 'animal.duck', 'loài cá lớn nhất đại dương': 'animal.whale', 'chim không biết bay sống ở Nam Cực': 'animal.penguin',
  'con bò sữa': 'animal.cow', 'con vật sọc đen trắng như ngựa': 'animal.zebra', 'loài khủng long to lớn': 'animal.dinosaur', 'con ong hút mật': 'animal.bee',
  'con ếch kêu ộp oạp': 'animal.frog', 'con rắn bò trên cỏ': 'animal.snake', 'chú khỉ leo cây': 'animal.monkey', 'hổ vằn rừng xanh': 'animal.tiger', 'con cá bơi dưới nước': 'animal.fish',
  'quả táo đỏ': 'food.qua-tao', 'trái chuối vàng': 'food.qua-chuoi', 'quả cam vàng ngọt': 'food.qua-cam', 'trái dâu tây chín': 'food.dau-tay', 'lát dưa hấu mát lạnh': 'food.dua-hau',
  'củ cà rốt màu cam': 'food.cu-ca-rot', 'ổ bánh mì nóng': 'food.banh-mi', 'chén cơm trắng': 'food.bat-com', 'ly sữa tươi': 'food.coc-sua',
  'chiếc xe hơi': 'vehicle.xe-o-to', 'xe đạp hai bánh': 'vehicle.xe-dap', 'tàu bay trên trời': 'vehicle.may-bay', 'đoàn tàu chạy trên đường ray': 'vehicle.tau-hoa',
  'xe chữa cháy': 'vehicle.xe-cuu-hoa', 'xe chở người bệnh': 'vehicle.xe-cuu-thuong', 'chiếc thuyền trên sông': 'vehicle.con-thuyen',
  'mặt trời chiếu sáng': 'weather.mat-troi', 'cầu vồng bảy sắc': 'weather.cau-vong', 'người làm bằng tuyết': 'weather.nguoi-tuyet',
  'chiếc cặp đi học': 'school.ba-lo', 'cây bút chì viết': 'school.but-chi', 'cái thước kẻ': 'school.thuoc-ke', 'cuốn sách để đọc': 'school.quyen-sach',
  'cô giáo đứng lớp': 'people.co-giao', 'chú lính chữa cháy': 'people.linh-cuu-hoa', 'thầy thuốc khám bệnh': 'people.bac-si', 'đứa bé mới sinh': 'people.em-be', 'người nấu ăn trong bếp': 'people.dau-bep',
  'bông hồng đỏ': 'plant.hoa-hong', 'loài hoa quay theo mặt trời': 'plant.hoa-huong-duong', 'cây thông Noel': 'plant.cay-thong',
  'cái giường ngủ': 'furniture.cai-giuong', 'đôi giày thể thao': 'clothes.doi-giay', 'chiếc váy công chúa': 'clothes.cai-vay', 'đôi găng tay mùa đông': 'clothes.gang-tay',
  'con mắt nhìn': 'body.con-mat', 'bàn tay có năm ngón': 'body.ban-tay', 'hàm răng trắng': 'body.cai-rang', 'lá cờ đỏ sao vàng': 'flag.co-viet-nam',
  'cái bánh có cắm nến': 'object.banh-sinh-nhat', 'đèn lồng trung thu': 'object.den-long', 'hành tinh chúng ta đang sống': 'space.trai-dat', 'con diều bay trên trời': 'object.con-dieu',
  'cái trống tùng tùng': 'music.cai-trong', 'chiếc đàn ghi ta': 'music.dan-ghi-ta', 'số ba': 'number.so-3', 'ngôi nhà nhỏ': 'object.ngoi-nha', 'chiếc đồng hồ chỉ giờ': 'object.dong-ho',
  'cái ô che mưa': 'object.cai-o', 'ngọn núi cao': 'scene.nui', 'ngôi trường của em': 'scene.truong-hoc', 'thác nước đổ': 'scene.thac-nuoc',
}
const NEG = ['niềm vui', 'tình bạn', 'phép cộng', 'sự trung thực', 'mùa xuân đến', 'giờ ra chơi', 'chăm chỉ học tập', 'bảo vệ môi trường', 'hôm nay là thứ hai', 'đúng hay sai',
  'chọn đáp án đúng', 'tổng của hai số', 'lòng biết ơn', 'sự tò mò', 'nhường nhịn bạn bè', 'xếp hàng trật tự', 'quy tắc lớp học', 'cảm ơn và xin lỗi', 'giữ gìn sức khỏe', 'tinh thần dũng cảm',
  'một ngày mới', 'cố gắng hết sức', 'giúp đỡ người khác', 'tiết kiệm điện', 'lắng nghe thầy cô']
// Khóa gold phải có thật trong đồ thị: tránh đo nhầm vì gõ sai id.
const bad = Object.values(POS).filter((id) => !ids.has(id)); if (bad.length) throw new Error('id gold không có: ' + bad.join(', '))

const cacheFile = 'scripts/tmp/vector-cache.json'
const cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {}
async function embed(texts) {
  const todo = [...new Set(texts)].filter((t) => !cache[t])
  for (let i = 0; i < todo.length; i += 30) {
    const batch = todo.slice(i, i + 30)
    for (let attempt = 1; ; attempt++) {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
        body: JSON.stringify({ requests: batch.map((t) => ({ model: 'models/gemini-embedding-001', content: { parts: [{ text: t }] }, taskType: 'SEMANTIC_SIMILARITY', outputDimensionality: 768 })) }) })
      if (res.status === 429 && attempt <= 4) { console.log('429 theo phút, chờ 40s (lần ' + attempt + ')'); await new Promise((r) => setTimeout(r, 40000)); continue }
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
      const j = await res.json()
      batch.forEach((t, k) => { cache[t] = j.embeddings[k].values })
      writeFileSync(cacheFile, JSON.stringify(cache))
      break
    }
    console.log('đã nhúng', Object.keys(cache).length)
    await new Promise((r) => setTimeout(r, 4000))
  }
}
await embed([...concepts.map(text), ...Object.keys(POS), ...NEG])
const cos = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i] } return d / Math.sqrt(x * y) }
const cv = concepts.map((c) => ({ id: c.id, v: cache[text(c)] }))
const rank = (q) => cv.map((c) => ({ id: c.id, s: cos(cache[q], c.v) })).sort((a, b) => b.s - a.s).slice(0, 2)
const rows = [...Object.entries(POS).map(([q, g]) => ({ q, g, r: rank(q) })), ...NEG.map((q) => ({ q, g: null, r: rank(q) }))]
console.log('khái niệm', concepts.length, 'câu đúng', Object.keys(POS).length, 'câu không có hình', NEG.length)
const pos = rows.filter((r) => r.g)
console.log('top1 đúng (không ngưỡng):', pos.filter((r) => r.r[0].id === r.g).length + '/' + pos.length)
for (const r of pos.filter((r) => r.r[0].id !== r.g)) console.log('  SAI', r.q, '=>', r.r[0].id, r.r[0].s.toFixed(3), '(đúng:', r.g + ')')
console.log('điểm top1 của câu đúng: ', pos.map((r) => r.r[0].s).sort((a, b) => a - b).map((x) => x.toFixed(2)).join(' '))
console.log('điểm top1 của câu KHÔNG có hình:', rows.filter((r) => !r.g).map((r) => r.r[0].s).sort((a, b) => a - b).map((x) => x.toFixed(2)).join(' '))
console.log('\nngưỡng biên  nhận_đúng nhận_sai nhận_nhầm_câu_trống bỏ_cuộc  độ_chính_xác')
const out = []
for (const t of [0.6, 0.65, 0.7, 0.72, 0.74, 0.76, 0.78, 0.8, 0.82, 0.85, 0.88]) for (const m of [0, 0.01, 0.02, 0.03, 0.05]) {
  let ok = 0, wrong = 0, falseNeg = 0, abst = 0
  for (const r of rows) { const [a, b] = r.r; const take = a.s >= t && a.s - b.s >= m
    if (!take) { abst++; continue } if (!r.g) falseNeg++; else if (a.id === r.g) ok++; else wrong++ }
  const prec = ok / Math.max(1, ok + wrong + falseNeg); out.push({ t, m, ok, wrong, falseNeg, abst, prec })
  if (m === 0 || m === 0.03) console.log(`${t.toFixed(2)}  ${m.toFixed(2)}   ${String(ok).padStart(4)} ${String(wrong).padStart(6)} ${String(falseNeg).padStart(10)} ${String(abst).padStart(10)}   ${(prec * 100).toFixed(1)}%`)
}
writeFileSync('scripts/tmp/vector-sweep.json', JSON.stringify(out))
