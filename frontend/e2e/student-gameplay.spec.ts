import { expect, test, type APIRequestContext, type Page, type TestInfo } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { API, clickCanvas, dragCanvas } from './gameplay-helpers'
import type {
  GameDsl, GameType, QuizQuestion, MatchingQuestion, DragDropQuestion, WordScrambleQuestion,
  OrderingQuestion, SpotTheTargetQuestion, AudioVisualMatchQuestion, OddOneOutQuestion, VisualClozeQuestion,
} from '../src/types/game-dsl.types'
import type { AnswerResult, PlayerSession, StudentGame } from '../src/types/game-student.types'
import { computeDragDropLayout } from '../src/games/drag-drop/dragDropLayout'
import { getOddOneOutLayout } from '../src/games/odd-one-out/oddOneOutLayout'
import { computeWordScrambleLayout } from '../src/games/word-scramble/wordScrambleLayout'

const types: GameType[] = ['QUIZ', 'MATCHING', 'DRAG_DROP', 'AUDIO_VISUAL_MATCH', 'ORDERING',
  'MEMORY_CARD', 'SPOT_THE_TARGET', 'WORD_SCRAMBLE', 'ODD_ONE_OUT', 'VISUAL_CLOZE']

async function fixture(request: APIRequestContext, gameType: GameType) {
  const email = 'student-e2e-' + crypto.randomUUID() + '@gmail.com'
  const password = 'Fixture-Aa1!' + crypto.randomUUID()
  const registration = await request.post(API + '/auth/register', {
    data: { email, password, fullName: 'Giáo viên E2E', acceptedPolicy: true },
  })
  expect(registration.status(), await registration.text()).toBe(201)
  const login = await request.post(API + '/auth/login', { data: { email, password } })
  expect(login.status(), await login.text()).toBe(200)
  const headers = { Authorization: 'Bearer ' + (await login.json()).data.accessToken }
  const draft = await request.post(API + '/games/generate', {
    headers, data: { gameType, gradeLevel: 'GRADE_1', subject: 'MATH', idea: 'Bé đếm số con vật' },
  })
  expect(draft.status(), await draft.text()).toBe(200)
  const { gameId, status: _status, updatedAt: _updatedAt, ...generated } = (await draft.json()).data as
    GameDsl & { gameId: string; status: string; updatedAt: string }
  const body: GameDsl = gameType === 'ODD_ONE_OUT'
    ? JSON.parse(await readFile(new URL('../../backend/src/test/resources/dsl-examples/odd-one-out-image.json', import.meta.url), 'utf8'))
    : generated
  if (body.gameType === 'AUDIO_VISUAL_MATCH') {
    body.metadata.title = 'Từ hạt đến quả – Nghe và chọn hình'
    body.questions = [{
      ...body.questions[0], audioText: 'Hạt táo',
      correct: { visualPrompt: 'Hạt táo', imageUrl: '/assets/custom/seed-to-fruit-v1/seed.png' },
      distractors: [{ visualPrompt: 'Hạt nảy mầm', imageUrl: '/assets/custom/seed-to-fruit-v1/sprout.png' }],
    }]
    delete body.questions[0].audioUrl
  }
  if (body.gameType === 'ODD_ONE_OUT') body.metadata.title = 'Từ hạt đến quả – Hình khác nhóm'
  body.metadata.presentation = { world: 'farm', carrier: 'balloon', layout: 'row' }
  if (body.gameType === 'SPOT_THE_TARGET') {
    for (const question of body.questions) question.hitRegion = { x: .5, y: .5, radius: .2 }
  }
  const update = await request.put(API + '/games/' + gameId, { headers, data: body })
  expect(update.status(), await update.text()).toBe(200)
  const publish = await request.post(API + '/games/' + gameId + '/publish', { headers })
  expect(publish.status(), await publish.text()).toBe(200)
  const { shareCode } = (await publish.json()).data
  expect(shareCode).toBeTruthy()
  return { body, gameId, shareCode: shareCode as string, headers }
}

async function start(page: Page, shareCode: string) {
  await page.goto('/play/' + shareCode, { waitUntil: 'domcontentloaded' })
  const sessionResponse = page.waitForResponse(response =>
    response.url() === API + '/games/shared/' + shareCode + '/play' && response.request().method() === 'POST')
  const questionsResponse = page.waitForResponse(response =>
    response.url().startsWith(API + '/sessions/') && response.url().endsWith('/questions'))
  await page.getByRole('button', { name: 'Bắt đầu', exact: true }).click()
  const session = await sessionResponse
  expect(session.status(), await session.text()).toBe(201)
  const questions = await questionsResponse
  expect(questions.status(), await questions.text()).toBe(200)
  const unlock = page.getByRole('button', { name: /Chạm để bắt đầu/i })
  await expect(unlock.or(page.getByRole('img', { name: /^Câu 1\// }).or(page.getByRole('heading', { name: /Xoay ngang điện thoại/ })).first())).toBeVisible()
  if (await unlock.isVisible()) await unlock.click()
  return { session: (await session.json()).data as PlayerSession, game: (await questions.json()).data as StudentGame }
}

// Teacher fixtures identify the expected answer. Student payload gives the displayed order;
// the app still submits via browser interactions and the assertions use the server verdict.
async function answer(page: Page, teacher: GameDsl, student: StudentGame, index: number) {
  const q = teacher.questions[index]
  const canvas = page.locator('canvas').first()
  switch (student.gameType) {
    case 'QUIZ': {
      const t = q as QuizQuestion
      const options = student.questions[index].options
      const pos = options.findIndex(item => item.text === t.options.find(o => o.id === t.correctOptionId)?.text)
      expect(pos).toBeGreaterThanOrEqual(0)
      await page.keyboard.press(String(pos + 1))
      return
    }
    case 'ODD_ONE_OUT': {
      const t = q as OddOneOutQuestion
      const items = student.questions[index].items
      const pos = items.findIndex(item => item.text === t.items.find(i => i.id === t.oddOneOutId)?.text)
      expect(pos).toBeGreaterThanOrEqual(0)
      const layout = getOddOneOutLayout(items.length)!
      const target = layout.positions[pos]
      await clickCanvas(canvas, target.x + layout.itemSize / 2, target.y + layout.itemSize / 2)
      return
    }
    case 'VISUAL_CLOZE': {
      const t = q as VisualClozeQuestion
      const options = student.questions[index].options
      const pos = options.findIndex(option => option === t.correctAnswer)
      expect(pos).toBeGreaterThanOrEqual(0)
      await page.keyboard.press(String(pos + 1))
      return
    }
    case 'AUDIO_VISUAL_MATCH': {
      const t = q as AudioVisualMatchQuestion
      const options = student.questions[index].options
      const pos = options.findIndex(option => option.visualPrompt === t.correct.visualPrompt)
      expect(pos).toBeGreaterThanOrEqual(0)
      await clickCanvas(canvas, (800 - (options.length * 160 + (options.length - 1) * 32)) / 2 + pos * 192 + 80, 250)
      return
    }
    case 'MATCHING': {
      const t = q as MatchingQuestion
      const { leftItems, rightItems } = student.questions[index]
      await expect(canvas).toBeVisible()
      const box = (await canvas.boundingBox())!
      const height = box.height / (box.width / 800)
      const rowHeight = Math.max(112, Math.ceil(64 / (box.width / 800)))
      const origin = height - 40 - 96 - 32 - leftItems.length * rowHeight - (leftItems.length - 1) * 24
      const y = (i: number) => origin + i * (rowHeight + 24) + rowHeight / 2
      for (const [i, left] of leftItems.entries()) {
        const pair = t.pairs.find(p => p.left.text === left.text)
        const target = rightItems.findIndex(item => item.text === pair?.right.text)
        expect(target).toBeGreaterThanOrEqual(0)
        await clickCanvas(canvas, 180, y(i))
        await clickCanvas(canvas, 620, y(target))
      }
      return
    }
    case 'DRAG_DROP': {
      const t = q as DragDropQuestion
      const s = student.questions[index]
      await expect(canvas).toBeVisible()
      const box = (await canvas.boundingBox())!
      const counts: Record<string, number> = {}
      const layout = () => computeDragDropLayout({
        items: s.items, dropZones: s.dropZones, hasAudio: Boolean(s.audioUrl),
        hasIllustration: Boolean(s.imageUrl), promptHeight: 24, minTouchPx: 64, scale: box.width / 800, zoneCounts: counts,
      })
      for (const item of s.items) {
        const current = layout()
        const start = current.trayPositions[item.id]
        const target = t.items.find(i => i.id === item.id)?.targetZoneId
        const zone = current.zones.find(z => z.id === target)!
        await dragCanvas(page, canvas, { x: start.x + current.itemSize / 2, y: start.y + current.itemSize / 2 },
          { x: zone.bounds.x + zone.bounds.width / 2, y: zone.bounds.y + zone.bounds.height / 2 })
        counts[zone.id] = (counts[zone.id] ?? 0) + 1
      }
      const final = layout()
      await clickCanvas(canvas, 400, final.confirmY + final.confirmHeight / 2)
      return
    }
    case 'WORD_SCRAMBLE': {
      const t = q as WordScrambleQuestion
      const s = student.questions[index]
      await expect(canvas).toBeVisible()
      const box = (await canvas.boundingBox())!
      const tiles = s.scrambledLetters.map((character, i) => ({ tileId: 'tile_' + i, character }))
      const layout = computeWordScrambleLayout({
        tiles, wordLength: tiles.length, hasAudio: Boolean(s.audioUrl),
        hasIllustration: Boolean(s.imageUrl), promptHeight: 24, scale: box.width / 800,
      })
      const used = new Set<number>()
      for (const [i, character] of [...t.correctWord].entries()) {
        const pos = tiles.findIndex((tile, n) => !used.has(n) && tile.character === character)
        expect(pos).toBeGreaterThanOrEqual(0)
        used.add(pos)
        const tray = layout.trayPositions[tiles[pos].tileId]
        const slot = layout.slotBounds[i]
        await clickCanvas(canvas, tray.x + layout.tileSize / 2, tray.y + layout.tileSize / 2)
        await clickCanvas(canvas, slot.x + slot.width / 2, slot.y + slot.height / 2)
      }
      await clickCanvas(canvas, 400, layout.confirmY + layout.confirmHeight / 2)
      return
    }
    case 'MEMORY_CARD': {
      const cards = page.getByRole('button', { name: /Thẻ (?:chưa lật số|\d+:)/ })
      const count = student.questions[index].pairs.length
      await expect(cards).toHaveCount(count * 2)
      for (let i = 0; i < count; i++) {
        await cards.nth(i).click()
        await cards.nth(i + count).click()
        await expect(cards.nth(i)).toBeDisabled()
      }
      return
    }
    case 'ORDERING': {
      const steps = [...(q as OrderingQuestion).steps].sort((a, b) => a.correctPosition - b.correctPosition)
      const cards = page.getByRole('button', { name: /^Vị trí \d+:/ })
      for (const [i, step] of steps.entries()) {
        const names = await cards.evaluateAll(elements => elements.map(e => e.getAttribute('aria-label')))
        const target = names.findIndex((name, n) => name === 'Vị trí ' + (n + 1) + ': ' + step.text)
        expect(target).toBeGreaterThanOrEqual(0)
        if (target !== i) {
          await cards.nth(target).click()
          await cards.nth(i).click()
        }
      }
      await page.getByRole('button', { name: /^Xong rồi!/ }).click()
      return
    }
    case 'SPOT_THE_TARGET': {
      const t = q as SpotTheTargetQuestion
      const target = page.getByRole('button', { name: 'Bức tranh tìm kiếm ' + t.targetDescription })
      await expect(target.getByTestId('spot-target-image')).toBeVisible()
      const box = (await target.boundingBox())!
      await target.click({ position: { x: box.width * t.hitRegion!.x, y: box.height * t.hitRegion!.y } })
    }
  }
}

async function capture(page: Page, info: TestInfo, name: string) {
  const directory = process.env.STUDENT_E2E_SCREENSHOTS
  if (directory) {
    await mkdir(directory, { recursive: true })
    await page.screenshot({ path: join(directory, name + '.png'), fullPage: true })
  } else {
    await info.attach(name, { body: await page.screenshot(), contentType: 'image/png' })
  }
}

for (const type of types) {
  test('student completes ' + type + ' with a real SELF session', async ({ page, request }, info) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1280, height: 1000 })
    const source = await fixture(request, type)
    const { session, game } = await start(page, source.shareCode)
    expect(session.sessionType).toBe('SELF')
    expect(game.gameType).toBe(type)
    const questions = game.questions
    expect(questions).toHaveLength(source.body.questions.length)
    const sessionPath = API + '/sessions/' + session.sessionId
    for (const [i, question] of questions.entries()) {
      await expect(page.getByRole('img', { name: 'Câu ' + (i + 1) + '/' + questions.length, exact: true })).toBeVisible()
      const graded = page.waitForResponse(response => response.url() === sessionPath + '/interactions'
        && response.request().method() === 'POST' && response.request().postDataJSON().questionId === question.id)
      await answer(page, source.body, game, i)
      const result = await graded
      expect(result.status(), await result.text()).toBe(200)
      expect((await result.json()).data as AnswerResult).toMatchObject({ status: 'CORRECT', isCorrect: true })
      await page.getByRole('button', { name: i === questions.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo' }).click()
    }
    await expect(page.getByRole('button', { name: 'Chơi lại', exact: true })).toBeVisible()
    const saved = await request.get(sessionPath + '/questions', {
      headers: { 'X-Participant-Id': session.participantId },
    })
    expect(saved.status(), await saved.text()).toBe(200)
    expect((await saved.json()).data.answeredQuestionIds).toEqual(questions.map(q => q.id))
    const report = await request.get(sessionPath + '/my-result', {
      headers: { 'X-Participant-Id': session.participantId },
    })
    expect(report.status(), await report.text()).toBe(200)
    expect((await report.json()).data).toMatchObject({ totalQuestions: questions.length,
      answeredCount: questions.length, correctCount: questions.length, incorrectCount: 0 })
    await capture(page, info, type.toLowerCase() + '-result')
  })
}

test('phone prompts for landscape and drag-drop handles touch without viewport scrolling', async ({ browser, request, baseURL }, info) => {
  test.setTimeout(180_000)
  const source = await fixture(request, 'DRAG_DROP')
  const context = await browser.newContext({
    baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
  })
  try {
    const page = await context.newPage()
    const { session, game } = await start(page, source.shareCode)
    const rotate = page.getByRole('heading', { name: 'Xoay ngang điện thoại để chơi nhé!' })
    await expect(rotate).toBeVisible()
    await capture(page, info, 'phone-portrait-prompt')
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(rotate).toBeHidden()
    const board = page.locator('[data-landscape-game="drag-drop"]')
    await expect(board).toBeVisible()
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    const cdp = await context.newCDPSession(page)
    const question = source.body.questions[0] as DragDropQuestion
    for (const [index, item] of question.items.entries()) {
      const from = board.locator('[data-drag-item="' + item.id + '"]')
      const to = board.locator('[data-drag-zone="' + item.targetZoneId + '"]')
      await expect(from).toBeInViewport({ ratio: 1 })
      await expect(to).toBeInViewport({ ratio: 1 })
      const a = (await from.boundingBox())!
      const b = (await to.boundingBox())!
      const x = a.x + a.width / 2, y = a.y + a.height / 2
      const endX = b.x + b.width / 2, endY = b.y + b.height / 2
      const scroll = () => page.evaluate(() => ({ x: window.scrollX, y: window.scrollY,
        visualX: visualViewport?.pageLeft, visualY: visualViewport?.pageTop }))
      const before = await scroll()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let step = 1; step <= 10; step++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove',
          touchPoints: [{ x: x + (endX - x) * step / 10, y: y + (endY - y) * step / 10 }] })
      }
      await expect(board).toHaveAttribute('data-dragging', '')
      expect(await scroll()).toEqual(before)
      if (index === 0) await capture(page, info, 'phone-landscape-during-touch')
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      expect(await scroll()).toEqual(before)
      await expect(from).toHaveAccessibleName(/đã đặt vào/)
    }
    const sessionPath = API + '/sessions/' + session.sessionId
    const graded = page.waitForResponse(response => response.url() === sessionPath + '/interactions'
      && response.request().method() === 'POST')
    await board.getByRole('button', { name: 'Xong rồi!' }).click()
    const result = await graded
    expect(result.status(), await result.text()).toBe(200)
    expect((await result.json()).data).toMatchObject({ status: 'CORRECT', isCorrect: true })
    const report = await request.get(sessionPath + '/my-result', {
      headers: { 'X-Participant-Id': session.participantId },
    })
    expect(report.status(), await report.text()).toBe(200)
    expect((await report.json()).data).toMatchObject({ answeredCount: 1, correctCount: 1 })
    expect(game.gameType).toBe('DRAG_DROP')
    await capture(page, info, 'phone-landscape-drag-submitted')
  } finally {
    await context.close()
  }
})

