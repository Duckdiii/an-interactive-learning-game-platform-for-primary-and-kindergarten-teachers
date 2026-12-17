import { expect, test } from '@playwright/test'
import { API, createGame, getPageAccessToken } from './gameplay-helpers'

test('PIN does not disclose class roster; teacher invite allows choosing a name', async ({ page, browser, request }) => {
  test.setTimeout(240_000)
  const game = await createGame(page, request, 'QUIZ', 'Bé kiểm tra nhận biết số')
  const headers = { Authorization: 'Bearer ' + getPageAccessToken(page) }
  const classroom = await page.request.post(API + '/classrooms', {
    headers, data: { className: 'Lớp kiểm thử quyền riêng tư' },
  })
  expect(classroom.status()).toBe(201)
  const { classroomId } = (await classroom.json()).data
  const roster = await page.request.put(API + '/classrooms/' + classroomId + '/students', {
    headers, data: { students: [{ displayName: 'Bạn Hoa' }, { displayName: 'Bạn Lá' }] },
  })
  expect(roster.status()).toBe(200)
  expect((await page.request.post(API + '/games/' + game.gameId + '/publish', { headers })).status()).toBe(200)

  await page.goto('/rooms/host/' + game.gameId)
  await page.getByLabel('Lớp học').selectOption(classroomId)
  await page.getByRole('button', { name: 'Mở phòng', exact: true }).click()
  await expect(page).toHaveURL(/\/presentation\//)
  await page.goto('/rooms/host/' + game.gameId)
  const link = page.getByRole('link', { name: 'Đường dẫn cho học sinh' })
  await expect(link).toHaveAttribute('href', /^\/join\/\d{6}#roster=[0-9a-f]{64}$/)
  const invitation = (await link.getAttribute('href'))!
  const pinOnly = invitation.split('#')[0]
  const pin = pinOnly.split('/').at(-1)

  // Reload restores the teacher session via the refresh cookie and retrieves the same private link.
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull()
  await page.reload()
  await expect(link).toHaveAttribute('href', invitation)
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull()

  const context = await browser.newContext({ baseURL: new URL(page.url()).origin })
  try {
    const guest = await context.newPage()
    await guest.goto(pinOnly)
    await expect(guest.getByText(/Hãy quét mã QR hoặc mở đường dẫn do giáo viên/)).toBeVisible()
    await expect(guest.getByLabel('Chọn tên của em')).toHaveCount(0)
    const publicLookup = await guest.request.get(API + '/sessions/by-code/' + pin)
    expect(publicLookup.status()).toBe(200)
    expect(publicLookup.headers()['cache-control']).toContain('no-store')
    const publicRoom = (await publicLookup.json()).data
    expect(publicRoom).toMatchObject({ rosterRequired: true, students: [] })
    expect(publicRoom).not.toHaveProperty('joinUrl')
    expect((await guest.request.get(API + '/sessions/' + publicRoom.sessionId)).status()).toBe(401)
    // Bảng xếp hạng có tên học sinh: người chưa vào phòng không đọc được.
    expect((await guest.request.get(API + '/sessions/' + publicRoom.sessionId + '/leaderboard')).status()).toBe(401)

    await guest.goto(invitation)
    const names = guest.getByLabel('Chọn tên của em')
    await names.selectOption({ label: 'Bạn Hoa' })
    await guest.getByRole('button', { name: 'Vào phòng', exact: true }).click()
    await expect(guest.getByText('Đang đợi giáo viên bắt đầu')).toBeVisible()

    // Giáo viên mời ra: máy bé quay về màn vào phòng và tên trong lớp được trả lại.
    await page.getByRole('button', { name: 'Mời Bạn Hoa ra' }).click()
    await expect(guest.getByText('Thầy cô đã mời em ra khỏi phòng. Em có thể vào lại.')).toBeVisible({ timeout: 15_000 })
    await expect(names.getByRole('option', { name: 'Bạn Hoa', exact: true })).toBeEnabled({ timeout: 15_000 })
  } finally {
    await context.close()
  }
})
