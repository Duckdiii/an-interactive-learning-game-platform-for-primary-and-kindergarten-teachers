import { expect, test, type Page } from '@playwright/test'
import { seededShuffle } from '../src/games/common/seededDerangement'
import type { GameDsl, GameType, QuizQuestion, MatchingQuestion, DragDropQuestion, WordScrambleQuestion, OrderingQuestion, MemoryCardQuestion, SpotTheTargetQuestion, AudioVisualMatchQuestion, OddOneOutQuestion, VisualClozeQuestion } from '../src/types/game-dsl.types'
import { API, createGame, getPageAccessToken } from './gameplay-helpers'

const TYPES: GameType[] = ['QUIZ', 'MATCHING', 'DRAG_DROP', 'AUDIO_VISUAL_MATCH', 'ORDERING', 'MEMORY_CARD', 'SPOT_THE_TARGET', 'WORD_SCRAMBLE', 'ODD_ONE_OUT', 'VISUAL_CLOZE']

// Chơi thử chạy trong khung cảnh của học sinh (DOM): tìm nút theo nội dung, không theo toạ độ canvas.
async function answer(page: Page, game: GameDsl, index: number) {
  const q = game.questions[index]
  // Ô chọn có chữ (kèm số phím hoặc hình): khớp đúng phần chữ.
  const choice = (text: string) => page.locator('[data-game-landscape] button')
    .filter({ has: page.getByText(text, { exact: true }) }).first()
  switch (game.gameType) {
    case 'QUIZ': {
      const quiz = q as QuizQuestion
      const position = quiz.options.findIndex(o => o.id === quiz.correctOptionId)
      expect(position).toBeGreaterThanOrEqual(0)
      await page.locator('[data-game-landscape="quiz"] button[data-answer-state]').nth(position).click()
      return
    }
    case 'ODD_ONE_OUT': {
      const odd = q as OddOneOutQuestion
      await choice(odd.items.find(item => item.id === odd.oddOneOutId)!.text).click()
      return
    }
    case 'VISUAL_CLOZE':
      await choice((q as VisualClozeQuestion).correctAnswer).click()
      return
    case 'AUDIO_VISUAL_MATCH':
      await page.locator('[data-game-landscape="audio-visual-match"]')
        .getByRole('button', { name: (q as AudioVisualMatchQuestion).correct.visualPrompt, exact: true }).click()
      return
    case 'MATCHING':
      for (const pair of (q as MatchingQuestion).pairs) {
        await page.locator(`button[data-side="left"][aria-label="${pair.left.text ?? pair.left.visualPrompt}"]`).click()
        await page.locator(`button[data-side="right"][aria-label="${pair.right.text ?? pair.right.visualPrompt}"]`).click()
      }
      await page.getByRole('button', { name: 'Xong rồi!' }).click()
      return
    case 'DRAG_DROP':
      for (const item of (q as DragDropQuestion).items) {
        await page.locator(`[data-drag-item="${item.id}"]`).click()
        await page.locator(`[data-drag-zone="${item.targetZoneId}"]`).click()
      }
      await page.getByRole('button', { name: 'Xong rồi!' }).click()
      return
    case 'WORD_SCRAMBLE': {
      const word = q as WordScrambleQuestion
      const used = new Set<number>()
      for (const [i, character] of [...word.correctWord].entries()) {
        const position = word.scrambledLetters.findIndex((letter, n) => !used.has(n) && letter === character)
        expect(position).toBeGreaterThanOrEqual(0)
        used.add(position)
        await page.locator(`[data-letter-tile="tile_${position}"]`).click()
        await page.locator(`[data-letter-slot="${i}"]`).click()
      }
      await page.getByRole('button', { name: 'Xong rồi!' }).click()
      return
    }
    case 'MEMORY_CARD': {
      const memory = q as MemoryCardQuestion
      const cards = page.getByRole('button', { name: /Thẻ (?:chưa lật số|\d+:)/ })
      // Thẻ được xáo theo id câu: dựng lại thứ tự đó để biết hai thẻ của từng cặp nằm đâu.
      const order = seededShuffle(Array.from({ length: memory.pairs.length * 2 }, (_, i) => Math.floor(i / 2)), memory.id)
      for (let pair = 0; pair < memory.pairs.length; pair++) {
        const [first, second] = order.flatMap((value, position) => (value === pair ? [position] : []))
        await cards.nth(first).click()
        await cards.nth(second).click()
        await expect(cards.nth(first)).toBeDisabled()
      }
      return
    }
    case 'ORDERING': {
      const ordered = [...(q as OrderingQuestion).steps].sort((a, b) => a.correctPosition - b.correctPosition)
      for (let i = 0; i < ordered.length; i++) {
        const cards = page.getByRole('button', { name: /^Vị trí \d+:/ })
        const names = await cards.evaluateAll(elements => elements.map(e => e.getAttribute('aria-label')))
        const target = names.findIndex(n => n === `Vị trí ${names.indexOf(n) + 1}: ${ordered[i].text}`)
        expect(target).toBeGreaterThanOrEqual(0)
        if (target !== i) { await cards.nth(target).click(); await cards.nth(i).click() }
      }
      await page.getByRole('button', { name: /^Xong rồi!/ }).click()
      return
    }
    case 'SPOT_THE_TARGET': {
      const spot = q as SpotTheTargetQuestion
      const target = page.getByRole('button', { name: `Bức tranh tìm kiếm ${spot.targetDescription}` })
      // Renderer chỉ nhận chạm khi ảnh đã hiện (tải xong hoặc lỗi tải).
      await expect(target.getByTestId('spot-target-image')).toBeVisible()
      const box = (await target.boundingBox())!
      await target.click({ position: { x: box.width * spot.hitRegion!.x, y: box.height * spot.hitRegion!.y } })
    }
  }
}

for (const type of TYPES) {
  test(`preview ${type}: feedback, all questions, completion and restart (local grading, real persistence)`, async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 1000 })
    const game = await createGame(page, request, type)
    if (game.gameType === 'CUSTOM') throw new Error('Expected DSL fixture')
    await page.getByRole('button', { name: 'Chơi thử', exact: true }).click()
    const panel = page.getByRole('region', { name: 'Màn chơi thử' })
    for (let i = 0; i < game.questions.length; i++) {
      await expect(panel.getByText(`Câu ${i + 1} trên ${game.questions.length}`, { exact: true })).toBeVisible()
      await answer(page, game, i)
      await expect(panel.getByRole('status').getByText('Đúng rồi!', { exact: true })).toBeVisible()
      await panel.getByRole('button', { name: i === game.questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo', exact: true }).click()
    }
    await page.getByRole('button', { name: 'Chơi lại', exact: true }).click()
    await expect(panel.getByText(`Câu 1 trên ${game.questions.length}`, { exact: true })).toBeVisible()
  })
}

test('audio request failure: can replay twice and still answer', async ({ page, request }) => {
  let failures = 0
  await page.route('**/media/uploads/e2e-missing.mp3', route => { failures++; return route.abort() })
  const game = await createGame(page, request, 'AUDIO_VISUAL_MATCH')
  if (game.gameType !== 'AUDIO_VISUAL_MATCH') throw new Error('Expected audio fixture')
  const { gameId, status: _status, updatedAt: _updatedAt, ...body } = game
  body.questions[0].audioUrl = '/media/uploads/e2e-missing.mp3'
  const token = getPageAccessToken(page)
  const saved = await page.request.put(API + '/games/' + gameId, {
    headers: { Authorization: 'Bearer ' + token }, data: body,
  })
  expect(saved.status(), await saved.text()).toBe(200)
  await page.reload()
  await page.getByRole('button', { name: 'Chơi thử', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Màn chơi thử' })
  const listen = panel.getByRole('button', { name: 'Nghe lại câu hỏi', exact: true })
  await expect.poll(() => failures).toBeGreaterThan(0)
  for (let attempt = 0; attempt < 2; attempt++) {
    const before = failures
    await listen.click()
    await expect.poll(() => failures).toBeGreaterThan(before)
  }
  await answer(page, game, 0)
  await expect(panel.getByRole('status').getByText('Đúng rồi!', { exact: true })).toBeVisible()
})
