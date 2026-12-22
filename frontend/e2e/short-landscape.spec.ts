import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { LOCAL_GRADERS } from '../src/player/api/localGrading'
import type { GameDsl, GameType } from '../src/types/game-dsl.types'

// Điện thoại cầm ngang, đã trừ thanh trình duyệt. API giả bằng page.route: chỉ đo bố cục, không cần dữ liệu thật.
test.use({ viewport: { width: 800, height: 320 } })

const FILES: Record<GameType, string> = {
  QUIZ: 'quiz', MATCHING: 'matching', DRAG_DROP: 'drag-drop', AUDIO_VISUAL_MATCH: 'audio-visual-match',
  ORDERING: 'ordering', MEMORY_CARD: 'memory-card', SPOT_THE_TARGET: 'spot-the-target',
  WORD_SCRAMBLE: 'word-scramble', ODD_ONE_OUT: 'odd-one-out', VISUAL_CLOZE: 'visual-cloze',
}

async function mockApi(page: Page, gameType: GameType, gradeLevel?: GameDsl['metadata']['gradeLevel']) {
  const url = new URL(`../../backend/src/test/resources/dsl-examples/${FILES[gameType]}.json`, import.meta.url)
  const dsl = JSON.parse(await readFile(url, 'utf8')) as GameDsl
  const question = dsl.questions[0]
  if (gradeLevel) dsl.metadata.gradeLevel = gradeLevel
  const game = { ...dsl, answeredQuestionIds: [], questions: [LOCAL_GRADERS[gameType].toStudent(question, 'seed')] }
  const info = { gameTitle: dsl.metadata.title, gameType, questionCount: 1, metadata: dsl.metadata, uiOverride: 'AUTO', themeId: null }
  const session = { sessionId: 's1', participantId: 'p1', nickname: 'Bé Na', sessionType: 'SELF', status: 'ACTIVE', expiresAt: '' }
  await page.route(/:\d+\/api\//, async (route) => {
    const path = new URL(route.request().url()).pathname
    const data = path.endsWith('/games/shared/ABC234') ? info
      : path.endsWith('/play') ? session
        : path.endsWith('/sessions/by-code/123456') ? { sessionId: 's1', gameTitle: dsl.metadata.title, sessionType: 'SOLO', status: 'ACTIVE', groupingStrategy: null, teams: [] }
          : path.endsWith('/join') ? { participantId: 'p1', nickname: 'Bé Na', team: null }
            : path.endsWith('/my-result') ? { score: 0, correctCount: 0, answeredCount: 0, totalQuestions: 1 }
              : path.endsWith('/questions') ? game
                : path.endsWith('/interactions') ? { status: 'INCORRECT', isCorrect: false, pointsEarned: 0, totalScore: 0, explanation: null, correctAnswer: LOCAL_GRADERS[gameType].correct(question, 'seed') }
                  : null
    await route.fulfill(data ? { json: { success: true, data } } : { status: 404, json: { success: false, error: { code: 'NOT_FOUND', message: '' } } })
  })
}

/** Nút hoặc sân vẽ nằm ngoài màn, hay bị thứ khác đè lên: bé không chạm được. */
const unreachable = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, canvas')]
  .filter((element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden')
  .filter((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect()
    if (left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1) return true
    const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
    return element.tagName === 'BUTTON' && !(hit && (element.contains(hit) || hit.contains(element)))
  })
  .map((element) => element.getAttribute('aria-label') || element.innerText || element.tagName))

async function startSelfPlay(page: Page) {
  await page.goto('/play/ABC234')
  const nickname = page.locator('#nickname')
  const start = page.getByRole('button', { name: 'Bắt đầu' })
  await expect(nickname.or(start)).toBeVisible()
  if (await nickname.isVisible()) {
    expect(await unreachable(page), 'màn biệt danh').toEqual([])
    await page.screenshot({ path: test.info().outputPath('biet-danh.png') })
    await nickname.fill('Bé Na')
    await page.getByRole('button', { name: 'Tiếp tục' }).click()
  }
  await start.click()
  await openBoard(page)
}

async function joinRoom(page: Page) {
  await page.goto('/join/123456')
  await page.locator('input').last().fill('Bé Na')
  await page.getByRole('button', { name: 'Vào phòng' }).click()
  await page.getByRole('button', { name: /Bắt đầu|Vào chơi/ }).click()
}

async function openBoard(page: Page) {
  const tap = page.getByRole('button', { name: /Chạm để bắt đầu/ })
  const board = page.locator('.landscape-board')
  await expect(tap.or(board)).toBeVisible()
  if (await tap.isVisible()) await tap.click()
  await expect(board).toBeVisible()
}

for (const gameType of Object.keys(FILES) as GameType[]) {
  test(`${gameType}: màn chơi không có nút ngoài tầm chạm`, async ({ page }) => {
    await mockApi(page, gameType)
    await startSelfPlay(page)
    await expect.poll(() => unreachable(page)).toEqual([])
  })
}

test('phòng chơi chung: dòng mã trên TV không đẩy sân chơi ra ngoài màn', async ({ page }) => {
  await mockApi(page, 'QUIZ')
  await joinRoom(page)
  await openBoard(page)
  await expect(page.getByText('Mã của em trên TV')).toBeInViewport()
  // Sân chơi cao đúng một màn: chữ thêm bên ngoài nó làm cả trang phải cuộn.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
  await expect.poll(() => unreachable(page)).toEqual([])
})

test('phòng chơi chung trên điện thoại dọc: dòng mã không đẩy nút nghe ra ngoài', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await mockApi(page, 'QUIZ', 'GRADE_4')
  await joinRoom(page)
  await expect(page.getByText('Mã của em trên TV')).toBeVisible()
  await expect(page.getByRole('button', { name: /Nghe các đáp án/ })).toBeInViewport({ ratio: 1 })
})

test('xếp sai thứ tự: chỉ còn đáp án đúng, không bóp dãy thẻ', async ({ page }) => {
  await mockApi(page, 'ORDERING')
  await startSelfPlay(page)
  await page.getByRole('button', { name: /Xong rồi/ }).click()
  await expect(page.locator('.landscape-order-answer')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.landscape-order-grid')).toBeHidden()
})

for (const grade of ['GRADE_1', 'GRADE_4'] as const) {
  test(`màn kết quả ${grade}: thấy đủ nút mà không phải cuộn`, async ({ page }) => {
    await mockApi(page, 'QUIZ', grade)
    await startSelfPlay(page)
    await page.locator('[data-game-landscape="quiz"] button[data-answer-state]').first().click()
    await page.getByRole('button', { name: /Xem kết quả/ }).click()
    await expect(page.getByRole('button', { name: /Chơi lại/ })).toBeVisible()
    await expect.poll(() => unreachable(page)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
  })
}
