import { expect, test } from '@playwright/test'
import type { Page, TestInfo } from '@playwright/test'

const API = 'http://localhost:18080/api'

async function enterAsNewTeacher(page: Page) {
  const suffix = crypto.randomUUID()
  const email = `guide-${suffix}@gmail.com`
  const password = `E2e-${suffix}-Aa1!`
  const registration = await page.request.post(`${API}/auth/register`, {
    data: { fullName: 'Giáo viên hướng dẫn', email, password, acceptedPolicy: true },
  })
  expect(registration.status(), await registration.text()).toBe(201)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

async function checkSpotlight(page: Page, target: string, title: string, testInfo: TestInfo, image: string) {
  const tip = page.getByRole('dialog', { name: title })
  await expect(tip).toBeVisible()
  const hole = await page.getByTestId('onboarding-highlight').boundingBox()
  const targetBox = await page.locator(target).boundingBox()
  const tipBox = await tip.boundingBox()
  expect(hole).not.toBeNull()
  expect(targetBox).not.toBeNull()
  expect(tipBox).not.toBeNull()
  expect(hole!.x).toBeLessThanOrEqual(targetBox!.x)
  expect(hole!.y).toBeLessThanOrEqual(targetBox!.y)
  const [canClickTarget, backgroundDimmed] = await page.locator(target).evaluate((node) => {
    const box = node.getBoundingClientRect()
    return [
      node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)),
      Boolean(document.elementFromPoint(1, 1)?.closest('[data-testid="onboarding-shade"]')),
    ]
  })
  expect(canClickTarget).toBe(true)
  expect(backgroundDimmed).toBe(true)
  expect(tipBox!.x).toBeGreaterThanOrEqual(0)
  expect(tipBox!.x + tipBox!.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  await page.screenshot({ path: testInfo.outputPath(image) })
}

for (const device of [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false },
  { name: 'mobile', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
]) {
  test.describe(device.name, () => {
    test.use({ viewport: device.viewport, hasTouch: device.hasTouch, isMobile: device.isMobile })
    test('giáo viên mới được hướng dẫn tạo, chơi thử và lưu', async ({ page }, testInfo) => {
      test.setTimeout(150_000)
      await enterAsNewTeacher(page)
      const invitation = page.getByRole('region', { name: 'Tạo trò chơi đầu tiên' })
      await expect(invitation).toBeVisible()
      await invitation.getByRole('button', { name: 'Bắt đầu hướng dẫn' }).click()
      await checkSpotlight(page, '#onboarding-create-target', 'Bước 1/3 · Tạo trò chơi', testInfo, '1-tao-tro-choi.png')
      if (device.hasTouch) {
        await page.setViewportSize({ width: 390, height: 430 })
        const example = page.getByRole('button', { name: 'Dùng ví dụ' })
        await example.tap()
        await expect(page.getByLabel('Mô tả trò chơi')).toHaveValue(/phép cộng/)
        await page.screenshot({ path: testInfo.outputPath('1-man-hinh-thap.png') })
        await page.setViewportSize(device.viewport)
      }
      await page.getByRole('button', { name: 'Dùng ví dụ' }).click()
      await expect(page.getByLabel('Mô tả trò chơi')).toHaveValue(/phép cộng/)
      await page.getByRole('button', { name: 'Tạo trò chơi', exact: true }).click()
      await expect(page).toHaveURL(/\/workspace\/editor\?gameId=.+&guide=1/)
      await checkSpotlight(page, '#play-test-button', 'Bước 2/3 · Chơi thử', testInfo, '2-choi-thu.png')

      await Promise.all([
        page.waitForResponse((response) => response.url().endsWith('/teacher/onboarding')
          && response.request().method() === 'POST' && response.request().postDataJSON().action === 'DEFER'),
        page.getByRole('button', { name: 'Để sau', exact: true }).click(),
      ])
      await expect(page.getByTestId('onboarding-spotlight')).toHaveCount(0)
      await page.goto('/dashboard')
      const resume = page.getByRole('button', { name: 'Hướng dẫn sử dụng' })
      await expect(resume).toBeVisible()
      await resume.click()
      await expect(page.getByRole('dialog', { name: 'Bước 2/3 · Chơi thử' })).toBeVisible()

      await page.locator('#play-test-button').click()
      const preview = page.getByRole('region', { name: 'Màn chơi thử' })
      const canvas = preview.locator('canvas').first()
      await expect(canvas).toBeVisible()
      const box = (await canvas.boundingBox())!
      const scale = box.width / 800
      // The fake quiz's first question has three options in two rows.
      const answer = { position: { x: 210 * scale, y: box.height - 380 * scale } }
      await expect(page.getByTestId('onboarding-spotlight')).toHaveCount(0)
      const [played] = await Promise.all([
        page.waitForResponse((response) => response.url().endsWith('/teacher/onboarding')
          && response.request().method() === 'POST' && response.request().postDataJSON().action === 'PLAYED'),
        device.hasTouch ? canvas.tap(answer) : canvas.click(answer),
      ])
      expect(played.status()).toBe(200)
      await preview.getByRole('button', { name: 'Thoát', exact: true }).click()
      await checkSpotlight(page, '#save-draft-button', 'Bước 3/3 · Lưu trò chơi', testInfo, '3-luu-tro-choi.png')
      await page.reload()
      await expect(page.getByRole('dialog', { name: 'Bước 3/3 · Lưu trò chơi' })).toBeVisible()
      await page.locator('#save-draft-button').click()
      await expect(page.getByRole('heading', { name: 'Trò chơi đầu tiên đã được lưu' })).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath('4-hoan-tat.png') })
      await page.getByRole('link', { name: 'Về Dashboard' }).click()
      await expect(page.getByRole('button', { name: 'Hướng dẫn sử dụng' })).toBeVisible()
      await expect(invitation).toHaveCount(0)
    })
  })
}
