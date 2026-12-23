// Load test: một lớp 35 em cùng mở link chơi và trả lời hết bộ câu hỏi.
// Chỉ chạy với backend E2E (AI giả, Postgres tạm), không chạy vào staging/production. Xem docs/testing/performance.md.
import http from 'k6/http'
import { check, fail, sleep } from 'k6'

const API = __ENV.API || 'http://localhost:18080/api'

export const options = {
  scenarios: {
    // 35 em x 3 lượt = 105 lượt: dưới ngưỡng 120 lượt mở mỗi IP của PlayStartRateLimiter.
    classroom: { executor: 'per-vu-iterations', vus: 35, iterations: 3, maxDuration: '3m' },
  },
  thresholds: {
    // Ngưỡng thời gian là trần rộng; máy dev đo p95 2,5-12 s nên có lần đỏ thật (xem tài liệu).
    checks: ['rate>0.99'],
    // Một request lỗi là bỏ luôn các câu sau nó, nên không chấp nhận lỗi nào và không chấp nhận lượt bị cắt.
    http_req_failed: ['rate==0'],
    dropped_iterations: ['count==0'],
    'http_req_duration{step:start}': ['p(95)<5000'],
    'http_req_duration{step:questions}': ['p(95)<5000'],
    'http_req_duration{step:answer}': ['p(95)<5000'],
  },
}

function params(headers, step) {
  return { headers: Object.assign({ 'Content-Type': 'application/json' }, headers), tags: { step: step || 'setup' } }
}

function data(response, status, what) {
  if (response.status !== status) fail(`${what}: ${response.status} ${response.body}`)
  return response.json('data')
}

// Chạy một lần: giáo viên tạo và xuất bản một game Quiz.
export function setup() {
  const account = { email: `k6-${Date.now()}@gmail.com`, password: `K6-${Date.now()}-Aa1!` }
  data(http.post(`${API}/auth/register`, JSON.stringify(Object.assign({ fullName: 'k6', acceptedPolicy: true }, account)), params({})), 201, 'register')
  const token = data(http.post(`${API}/auth/login`, JSON.stringify(account), params({})), 200, 'login').accessToken
  const auth = { Authorization: `Bearer ${token}` }
  const draft = data(http.post(`${API}/games/generate`,
    JSON.stringify({ gameType: 'QUIZ', gradeLevel: 'GRADE_1', subject: 'MATH', idea: 'Bé đếm số con vật' }), params(auth)), 200, 'generate')
  const published = data(http.post(`${API}/games/${draft.gameId}/publish`, null, params(auth)), 200, 'publish')
  // Khởi động nóng một lượt (JIT, pool kết nối) để số đo không lẫn chi phí lần chạy đầu.
  play(published.shareCode, 'warmup')
  return { shareCode: published.shareCode }
}

export default function ({ shareCode }) {
  play(shareCode)
}

function play(shareCode, warmup) {
  const session = data(http.post(`${API}/games/shared/${shareCode}/play`,
    JSON.stringify({ nickname: warmup || `em ${__VU}` }), params({}, warmup || 'start')), 201, 'start')
  const participant = { 'X-Participant-Id': session.participantId }
  const game = data(http.get(`${API}/sessions/${session.sessionId}/questions`, params(participant, warmup || 'questions')), 200, 'questions')

  for (const question of game.questions) {
    sleep(1) // em đọc câu hỏi
    const response = http.post(`${API}/sessions/${session.sessionId}/interactions`,
      JSON.stringify({ questionId: question.id, timeSpentMs: 1000, selectedOptionId: question.options[0].id }),
      params(participant, warmup || 'answer'))
    check(response, { 'câu trả lời được chấm': (r) => r.status === 200 && ['CORRECT', 'INCORRECT'].includes(r.json('data.status')) })
  }
}
