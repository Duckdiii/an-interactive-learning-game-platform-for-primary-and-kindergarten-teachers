import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { API, createGame, getPageAccessToken } from './gameplay-helpers'

// Trợ năng theo WCAG 2 A/AA. Chỉ chặn lỗi mức serious và critical; danh sách đầy đủ đính kèm trong report.
// axe chỉ bắt được một phần lỗi trợ năng và không đọc được nội dung vẽ trong canvas. Xem docs/testing/accessibility.md.
async function scan(page: Page, info: TestInfo, name: string) {
  // Chờ hiệu ứng mờ dần xong, nếu không axe đo nhầm độ tương phản giữa chừng.
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => Promise.allSettled(document.getAnimations()
    .filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)))
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  await info.attach(`axe-${name}.json`, { body: JSON.stringify(violations, null, 2), contentType: 'application/json' })
  const serious = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect.soft(serious, name).toEqual([])
}

test('màn công khai', async ({ page }, info) => {
  for (const path of ['/login', '/register', '/forgot-password', '/join']) {
    await page.goto(path)
    await expect(page.locator('input').first()).toBeVisible()
    await scan(page, info, path.slice(1))
  }
})

test('màn giáo viên và màn học sinh', async ({ page, request }, info) => {
  const game = await createGame(page, request, 'QUIZ')
  await expect(page.getByRole('button', { name: /Xuất bản/ }).first()).toBeVisible()
  await scan(page, info, 'editor')

  const published = await request.post(`${API}/games/${game.gameId}/publish`,
    { headers: { Authorization: `Bearer ${getPageAccessToken(page)}` } })
  expect(published.status(), await published.text()).toBe(200)
  const { shareCode } = (await published.json()).data

  for (const path of ['/dashboard', '/games/new', '/workspace']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    // Không để quét nhầm màn: bị đẩy về đăng nhập hoặc màn báo lỗi thì đỏ ngay.
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await expect(page.getByRole('heading').first()).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await scan(page, info, path.slice(1))
  }

  await page.goto(`/play/${shareCode}`)
  const start = page.getByRole('button', { name: 'Bắt đầu', exact: true })
  await expect(start).toBeVisible()
  await scan(page, info, 'play-start')
  await start.click()
  const unlock = page.getByRole('button', { name: /Chạm để bắt đầu/i })
  await expect(unlock.or(page.getByRole('img', { name: /^Câu 1\// }))).toBeVisible()
  if (await unlock.isVisible()) await unlock.click()
  await scan(page, info, 'play-question')
})
