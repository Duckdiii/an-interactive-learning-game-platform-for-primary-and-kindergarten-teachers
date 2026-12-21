#!/usr/bin/env node
// Sinh backend/src/main/resources/assets/game-asset-repo-store-paths.json: với mỗi hình của danh mục repo (game-asset-catalog.json),
// đường dẫn bản sao của nó trên kho Supabase Storage (bucket game-assets), tra theo cột in_repo của index.csv thư mục tài nguyên gốc.
//   node scripts/assets/build-repo-store-paths.mjs <thư mục tài nguyên gốc>
// Hình repo không có bản sao trên kho thì không có mục: backend không đưa nó cho AI khi đã cấu hình kho (xem GameAssetCatalog).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseIndex } from './build-store-asset-catalog.mjs'

const SAFE_PATH = /^[A-Za-z0-9._/-]+$/

/** Nhiều bản cùng nguồn: ưu tiên bản cùng họ phong cách, rồi theo thứ tự mã ký tự cho ổn định giữa các máy. */
export function toRepoStorePaths(rows, repoAssets) {
  const byRepoUrl = new Map()
  for (const r of rows) {
    if (r.kind !== 'graphics' || !r.in_repo || !SAFE_PATH.test(r.path) || r.path.includes('..')) continue
    for (const url of r.in_repo.split('|').map((u) => u.trim()).filter(Boolean)) {
      if (!byRepoUrl.has(url)) byRepoUrl.set(url, [])
      byRepoUrl.get(url).push(r)
    }
  }
  const paths = []
  for (const asset of repoAssets) {
    const candidates = byRepoUrl.get(asset.url)
    if (!candidates) continue
    const sorted = [...candidates].sort((a, b) => (a.family === asset.family ? 0 : 1) - (b.family === asset.family ? 0 : 1) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    paths.push({ id: asset.id, path: sorted[0].path })
  }
  return paths
}

export function formatRepoStorePaths(paths) {
  const description = 'Đường dẫn trên kho Supabase Storage (bucket game-assets) của bản sao mỗi hình trong game-asset-catalog.json. SINH TỰ ĐỘNG từ index.csv '
    + 'của thư mục tài nguyên gốc bằng `node scripts/assets/build-repo-store-paths.mjs <thư mục gốc>`; không sửa tay. Có kho thì backend đưa hình repo cho AI '
    + 'với url = ASSET_STORAGE_PUBLIC_URL + "/" + path; hình không có mục ở đây thì không đưa cho AI.'
  return `{\n  "description": ${JSON.stringify(description)},\n  "assets": [\n${paths.map((p) => `    ${JSON.stringify(p)}`).join(',\n')}\n  ]\n}\n`
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const masterDir = process.argv[2]
  if (!masterDir) {
    console.error('Thiếu đường dẫn thư mục tài nguyên gốc: node scripts/assets/build-repo-store-paths.mjs <thư mục gốc>')
    process.exit(1)
  }
  const resources = fileURLToPath(new URL('../../backend/src/main/resources/assets/', import.meta.url))
  const repoAssets = JSON.parse(readFileSync(join(resources, 'game-asset-catalog.json'), 'utf8')).assets
  const paths = toRepoStorePaths(parseIndex(readFileSync(join(masterDir, 'index.csv'), 'utf8')), repoAssets)
  writeFileSync(join(resources, 'game-asset-repo-store-paths.json'), formatRepoStorePaths(paths))
  console.log(`Đã ghi game-asset-repo-store-paths.json (${paths.length}/${repoAssets.length} hình repo có bản trên kho).`)
}
