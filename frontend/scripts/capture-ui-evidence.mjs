import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

/**
 * Chụp ảnh bằng chứng giao diện (desktop 1280x800 + mobile 390x844) bằng Playwright
 * cho các route chỉ định và sinh đoạn Markdown sẵn sàng dán vào mục "Bằng chứng" của PR.
 *
 * Ví dụ chạy cục bộ (khi frontend dev/preview server đang chạy):
 *   npm run capture:ui
 *   npm run capture:ui -- --url http://localhost:5173 --routes /,/login,/register --out ../ui-snapshots/pr-evidence
 */
function parseArgs(argv) {
  const opts = {
    url: process.env.UI_EVIDENCE_URL ?? 'http://localhost:5173',
    routes: ['/', '/login', '/register'],
    out: resolve(process.cwd(), '../ui-snapshots/latest'),
    waitMs: 800,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = argv[i + 1]
    if (arg === '--url' && next) { opts.url = next; i += 1 }
    else if (arg === '--routes' && next) { opts.routes = next.split(',').map((r) => r.trim()).filter(Boolean); i += 1 }
    else if (arg === '--out' && next) { opts.out = resolve(process.cwd(), next); i += 1 }
    else if (arg === '--wait' && next) { opts.waitMs = Number(next) || 800; i += 1 }
  }
  return opts
}

function slugOf(route) {
  const clean = route.replace(/^\/+/, '').replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-+|-+$/g, '')
  return clean || 'home'
}

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
]

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const baseUrl = opts.url.replace(/\/+$/, '')
  mkdirSync(opts.out, { recursive: true })

  const browser = await chromium.launch()
  const captured = []
  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
      const page = await context.newPage()
      for (const route of opts.routes) {
        const path = route.startsWith('/') ? route : `/${route}`
        const target = `${baseUrl}${path}`
        await page.goto(target, { waitUntil: 'networkidle', timeout: 30_000 })
        await page.waitForTimeout(opts.waitMs)
        const file = `${slugOf(path)}-${vp.name}.png`
        const fullPath = resolve(opts.out, file)
        await page.screenshot({ path: fullPath, fullPage: true })
        captured.push({ route: path, viewport: `${vp.name} (${vp.width}x${vp.height})`, file })
        console.log(`Captured ${path} [${vp.name}] -> ${fullPath}`)
      }
      await context.close()
    }
  } finally {
    await browser.close()
  }

  const lines = [
    '# Bằng chứng giao diện tự động',
    '',
    `- URL nguồn: \`${baseUrl}\``,
    `- Thời điểm: ${new Date().toISOString()}`,
    '',
    '| Màn hình | Khung nhìn | Tệp ảnh |',
    '|---|---|---|',
    ...captured.map((c) => `| \`${c.route}\` | ${c.viewport} | \`${c.file}\` |`),
    '',
  ]
  const summaryPath = resolve(opts.out, 'EVIDENCE.md')
  writeFileSync(summaryPath, lines.join('\n'), 'utf8')
  console.log(`Summary written -> ${summaryPath}`)
}

main().catch((err) => {
  console.error('Capture UI evidence failed:', err.message)
  process.exitCode = 1
})
