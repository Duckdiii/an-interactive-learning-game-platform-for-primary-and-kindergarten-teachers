import { expect, test, type Locator } from '@playwright/test'

import { createGame } from './gameplay-helpers'

// shortcut: coordinates target the fixed ROW fixture, not arbitrary moving layouts; update with the layout contract.
async function quizOption(canvas: Locator, index: number, count: number) {
  expect(index).toBeGreaterThanOrEqual(0)
  await expect(canvas).toBeVisible()
  // Retry remounts ResponsiveStage at its design width before ResizeObserver scales it.
  // Measure only after the canvas fits its container.
  await expect.poll(() => canvas.evaluate((element) => {
    const container = element.closest('.konvajs-content')?.parentElement
    if (!container) return false
    return Math.abs(element.getBoundingClientRect().width - Math.min(800, container.clientWidth)) < 1
  })).toBe(true)
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  const scale = box!.width / 800
  const rows = Math.ceil(count / 2)
  const origin = box!.height / scale - 40 - (rows * 200 + (rows - 1) * 40)
  await canvas.click({ position: { x: (210 + (index % 2) * 380) * scale, y: (origin + Math.floor(index / 2) * 240 + 100) * scale } })
}

for (const width of [360, 768, 1280]) {
  test(`QUIZ feedback, retry, completion and restart at ${width}px`, async ({ page, request }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 1000 })
    const game = await createGame(page, request, 'QUIZ', 'Đếm con vật từ 1 đến 5')
    if (game.gameType !== 'QUIZ') throw new Error('Expected Quiz fixture')
    await page.getByRole('button', { name: 'Chơi thử', exact: true }).click()
    const panel = page.getByRole('region', { name: 'Màn chơi thử' })
    await expect(panel.getByText('Câu 1 trên 2', { exact: true })).toBeVisible()
    const first = game.questions[0].options as Array<{ text: string }>
    await quizOption(panel.locator('canvas').first(), first.findIndex(o => o.text !== '3'), first.length)
    await expect(panel.getByText('Có chỗ chưa đúng, mình cùng xem lại nhé! Đáp án đúng đã được đánh dấu trên màn hình.', { exact: true })).toBeVisible()
    await panel.getByRole('button', { name: 'Thử lại câu này' }).click()
    await quizOption(panel.locator('canvas').first(), first.findIndex(o => o.text === '3'), first.length)
    await expect(panel.getByText('Đúng rồi!', { exact: true })).toBeVisible()
    await panel.getByRole('button', { name: 'Câu tiếp theo' }).click()
    await expect(panel.getByText('Câu 2 trên 2', { exact: true })).toBeVisible()
    const second = game.questions[1].options as Array<{ text: string }>
    await quizOption(panel.locator('canvas').first(), second.findIndex(o => o.text === '1'), second.length)
    await expect(panel.getByText('Đúng rồi!', { exact: true })).toBeVisible()
    await panel.getByRole('button', { name: 'Xem kết quả' }).click()
    await expect(page.getByRole('heading', { name: 'Kết quả chơi thử' })).toBeVisible()
    await expect(page.getByText('Đúng 2/2 câu', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Chơi lại', exact: true }).click()
    await expect(page.getByText('Câu 1 trên 2', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}

test('CPF real generation/save/load, pointer gameplay, completion and restart', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 1000 })
  const game = await createGame(page, request, 'CUSTOM', 'Nhận biết từ ghép', 'VIETNAMESE', 'GRADE_2')
  if (game.gameType !== 'CUSTOM') throw new Error('Expected CPF fixture')
  expect(game.cpf.content.rounds).toHaveLength(2)
  await page.getByRole('button', { name: 'Chơi thử', exact: true }).click()
  await expect(page.getByText('Màn 1: Từ nào là từ ghép?', { exact: true })).toBeAttached()
  const canvas = page.locator('canvas').first()
  // The static ROW fixture has three centers at x=245/640/1035 and y=415 on a 1280x720 stage.
  for (const [round, x] of [[1, 245], [2, 640]]) {
    await expect(page.getByText(`Màn ${round}: Từ nào là từ ghép?`, { exact: true })).toBeAttached()
    const box = await canvas.boundingBox()
    expect(box).not.toBeNull()
    await canvas.click({ position: { x: x * box!.width / 1280, y: 415 * box!.width / 1280 } })
    if (round === 1) await expect(page.getByText('Màn 2: Từ nào là từ ghép?', { exact: true })).toBeAttached()
  }
  await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Chơi lại', exact: true }).click()
  await expect(page.getByText('Màn 1: Từ nào là từ ghép?', { exact: true })).toBeAttached()
})
