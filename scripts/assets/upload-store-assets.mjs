#!/usr/bin/env node
// Tải các hình trong game-asset-store-catalog.json từ thư mục tài nguyên gốc lên bucket kho hình (Supabase Storage).
//   node --env-file=backend/.env scripts/assets/upload-store-assets.mjs <thư mục gốc> [--dry-run]
// Cần SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (khóa chỉ dùng ở máy/backend, không đưa vào frontend), ASSET_STORAGE_BUCKET (mặc định game-assets).
// Bucket phải được tạo sẵn ở chế độ công khai; script không tự tạo bucket. Tải đè (x-upsert) nên chạy lại được.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CONTENT_TYPES = { svg: 'image/svg+xml', png: 'image/png' }

export function contentTypeOf(path) {
  const type = CONTENT_TYPES[path.split('.').pop().toLowerCase()]
  if (!type) throw new Error(`Không hỗ trợ loại tệp: ${path}`)
  return type
}

/**
 * SVG phát công khai không được chứa thứ chạy được hay tải tài nguyên ngoài khi mở thẳng URL. Hình tĩnh không cần những thứ dưới đây,
 * nên chặn rộng tay (thà từ chối nhầm rồi xem tay còn hơn lọt): mọi DTD/entity và tham chiếu ký tự số (che giấu chữ), mọi phần tử có
 * tiền tố namespace (h:script, h:iframe), hoạt ảnh (set/animate đổi được href), script, nhúng HTML, sự kiện on*, href/url() ra ngoài.
 */
export function unsafeSvgReason(text) {
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) return 'có DOCTYPE/ENTITY'
  if (/&#/.test(text)) return 'có tham chiếu ký tự số (&#)'
  if (/<\/?[A-Za-z_][\w.-]*:[\w.-]+/.test(text)) return 'có phần tử mang tiền tố namespace'
  if (/<(script|foreignObject|iframe|embed|object|set|animate\w*|handler|listener)\b/i.test(text)) return 'có phần tử chạy được/hoạt ảnh/nhúng'
  if (/\son[a-z]+\s*=/i.test(text)) return 'có thuộc tính sự kiện on*'
  if (/javascript:|data:text/i.test(text)) return 'có javascript: hoặc data:text'
  // Namespace mặc định khác SVG (xmlns="…xhtml") cho phép <img src>, <meta refresh> mà không cần tiền tố.
  if (/\sxmlns\s*=\s*["'](?!http:\/\/www\.w3\.org\/2000\/svg["'])/i.test(text)) return 'có namespace mặc định khác SVG'
  if (/\s(src|content|http-equiv)\s*=/i.test(text)) return 'có thuộc tính src/content/http-equiv'
  // CSS escape (u\72l) và @import, image-set() tải ngoài mà không cần chữ "url(".
  if (/\\|@import|image-set\(/i.test(text)) return 'có CSS escape, @import hoặc image-set()'
  // Ký tự có nghĩa đầu tiên phải là "#" (lookahead sau \s* sẽ bị lùi khoảng trắng mà lọt, nên so thẳng ký tự).
  if (/href\s*=\s*["']\s*[^\s"'#]/i.test(text)) return 'có liên kết ra ngoài (href không phải #id)'
  if (/url\(\s*["']?\s*[^\s"'#)]/i.test(text)) return 'có url() ra ngoài (không phải #id)'
  return null
}

/** Tải vào project/bucket A mà backend dựng URL sang B thì trẻ thấy hình hỏng: URL công khai phải đúng project và bucket đang tải. */
export function checkStoreTarget({ SUPABASE_URL = '', ASSET_STORAGE_BUCKET = 'game-assets', ASSET_STORAGE_PUBLIC_URL = '' }) {
  if (!ASSET_STORAGE_PUBLIC_URL) return
  const expected = `${SUPABASE_URL.trim().replace(/\/+$/, '')}/storage/v1/object/public/${ASSET_STORAGE_BUCKET}`
  if (ASSET_STORAGE_PUBLIC_URL.trim().replace(/\/+$/, '') !== expected) {
    throw new Error(`ASSET_STORAGE_PUBLIC_URL phải là ${expected}`)
  }
}

async function main() {
  const [masterDir] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const dryRun = process.argv.includes('--dry-run')
  const { ASSET_STORAGE_BUCKET = 'game-assets' } = process.env
  if (!masterDir) throw new Error('Thiếu đường dẫn thư mục tài nguyên gốc')
  checkStoreTarget(process.env)
  const catalogFile = fileURLToPath(new URL('../../backend/src/main/resources/assets/game-asset-store-catalog.json', import.meta.url))
  const { assets } = JSON.parse(readFileSync(catalogFile, 'utf8'))

  // Đọc và kiểm hết trước khi tải, để một tệp hỏng không để bucket ở trạng thái nửa vời.
  const files = assets.map((a) => {
    const data = readFileSync(join(masterDir, a.path))
    const type = contentTypeOf(a.path)
    const reason = type === 'image/svg+xml' ? unsafeSvgReason(data.toString('utf8')) : null
    if (reason) throw new Error(`${a.path}: SVG không an toàn (${reason})`)
    return { path: a.path, data, type }
  })
  if (dryRun) {
    console.log(`Kiểm xong ${files.length} tệp, không tải (--dry-run).`)
    return
  }
  const store = await openPublicBucket(process.env)
  for (const f of files) await store.upload(f.path, f.data, f.type)
  console.log(`Đã tải ${files.length} tệp lên bucket ${ASSET_STORAGE_BUCKET}.`)
}

/** Kiểm bucket đã có và công khai, trả hàm tải đè một tệp (x-upsert nên chạy lại được). */
export async function openPublicBucket({ SUPABASE_URL = '', SUPABASE_SERVICE_ROLE_KEY = '', ASSET_STORAGE_BUCKET = 'game-assets' }) {
  if (!SUPABASE_URL.startsWith('https://') || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Thiếu SUPABASE_URL (https) hoặc SUPABASE_SERVICE_ROLE_KEY; chạy với --env-file=backend/.env')
  }
  const base = SUPABASE_URL.replace(/\/+$/, '')
  const auth = { Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, apikey: SUPABASE_SERVICE_ROLE_KEY }
  const bucket = await fetch(`${base}/storage/v1/bucket/${ASSET_STORAGE_BUCKET}`, { headers: auth })
  if (!bucket.ok) throw new Error(`Không đọc được bucket ${ASSET_STORAGE_BUCKET} (HTTP ${bucket.status}); hãy tạo bucket công khai trước`)
  if ((await bucket.json()).public !== true) throw new Error(`Bucket ${ASSET_STORAGE_BUCKET} chưa ở chế độ công khai`)
  return {
    async upload(path, data, type) {
      const res = await fetch(`${base}/storage/v1/object/${ASSET_STORAGE_BUCKET}/${path}`, {
        method: 'POST', headers: { ...auth, 'Content-Type': type, 'x-upsert': 'true', 'Cache-Control': 'max-age=86400' }, body: data,
      })
      if (!res.ok) throw new Error(`Tải ${path} lỗi HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
    },
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
}
