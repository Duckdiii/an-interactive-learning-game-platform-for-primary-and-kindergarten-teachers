import type { CpfGame, CpfRound, CpfRoundAnswer } from '../../types/cpf-game.types'

// Sửa nội dung màn chơi CPF, giữ `content.rounds` và `answerKey.rounds` khớp nhau. Kiểm duyệt đầy đủ vẫn ở máy chủ khi lưu.

export const MIN_CHOICES = 2
export const MAX_CHOICES = 8

export const correctIds = (answer: CpfRoundAnswer) => ('correctChoiceIds' in answer ? answer.correctChoiceIds : [])

export const zoneOf = (answer: CpfRoundAnswer, choiceId: string) =>
  'placements' in answer ? answer.placements.find((p) => p.choiceId === choiceId)?.zoneId : undefined

export function updateRound(game: CpfGame, index: number, round: CpfRound, answer = game.answerKey.rounds[index]): CpfGame {
  return {
    ...game,
    content: { ...game.content, rounds: game.content.rounds.map((r, i) => (i === index ? round : r)) },
    answerKey: { rounds: game.answerKey.rounds.map((a, i) => (i === index ? answer : a)) },
  }
}

export function toggleCorrect(game: CpfGame, index: number, choiceId: string): CpfGame {
  const round = game.content.rounds[index]
  const current = correctIds(game.answerKey.rounds[index])
  const next =
    round.task === 'PICK_ONE' ? [choiceId]
      : current.includes(choiceId) ? current.filter((id) => id !== choiceId) : [...current, choiceId]
  return updateRound(game, index, round, { roundId: round.id, correctChoiceIds: next })
}

export function setZone(game: CpfGame, index: number, choiceId: string, zoneId: string): CpfGame {
  const round = game.content.rounds[index]
  const answer = game.answerKey.rounds[index]
  const placements = round.choices.map((c) => ({ choiceId: c.id, zoneId: c.id === choiceId ? zoneId : (zoneOf(answer, c.id) ?? '') }))
  return updateRound(game, index, round, { roundId: round.id, placements })
}

export function addChoice(game: CpfGame, index: number): CpfGame {
  const round = game.content.rounds[index]
  if (round.choices.length >= MAX_CHOICES) return game
  let n = 1
  while (round.choices.some((c) => c.id === `c${n}`)) n++
  const next = { ...round, choices: [...round.choices, { id: `c${n}`, label: '' }] }
  const answer = game.answerKey.rounds[index]
  if (round.task !== 'SORT' || !('placements' in answer)) return updateRound(game, index, next)
  const zoneId = round.zones?.[0]?.id ?? ''
  return updateRound(game, index, next, { roundId: round.id, placements: [...answer.placements, { choiceId: `c${n}`, zoneId }] })
}

// Bỏ đúng đáp án đang đúng thì KHÔNG tự chọn đáp án khác: cô phải tự chọn (draftProblem chặn lưu).
export function removeChoice(game: CpfGame, index: number, choiceId: string): CpfGame {
  const round = game.content.rounds[index]
  if (round.choices.length <= MIN_CHOICES) return game
  const next = { ...round, choices: round.choices.filter((c) => c.id !== choiceId) }
  const answer = game.answerKey.rounds[index]
  return renumber(updateRound(game, index, next, 'placements' in answer
    ? { roundId: round.id, placements: answer.placements.filter((p) => p.choiceId !== choiceId) }
    : { roundId: round.id, correctChoiceIds: answer.correctChoiceIds.filter((id) => id !== choiceId) }))
}

// Id màn và lựa chọn đi theo vị trí (đặc tả CPF mục 1.5): đánh lại cả trong đáp án.
function renumber(game: CpfGame): CpfGame {
  const rounds = game.content.rounds.map((round, r) => {
    const answer = game.answerKey.rounds[r]
    const ids = new Map(round.choices.map((choice, i) => [choice.id, `c${i + 1}`]))
    const id = (old: string) => ids.get(old) ?? old
    return {
      round: { ...round, id: `r${r + 1}`, choices: round.choices.map((choice) => ({ ...choice, id: id(choice.id) })) },
      answer: 'placements' in answer
        ? { roundId: `r${r + 1}`, placements: answer.placements.map((p) => ({ ...p, choiceId: id(p.choiceId) })) }
        : { roundId: `r${r + 1}`, correctChoiceIds: answer.correctChoiceIds.map(id) },
    }
  })
  return { ...game, content: { ...game.content, rounds: rounds.map((x) => x.round) }, answerKey: { rounds: rounds.map((x) => x.answer) } }
}

// So như máy chủ: không phân biệt hoa thường và khoảng trắng thừa, giữ dấu tiếng Việt.
const repeated = (items: { label: string }[]) =>
  new Set(items.map((item) => item.label.trim().replace(/\s+/g, ' ').toLowerCase())).size < items.length

/** Lỗi dễ thấy nhất đang chặn lưu, hoặc null. */
export function draftProblem(game: CpfGame): string | null {
  if (!game.metadata.title.trim()) return 'Tên trò chơi còn trống.'
  if (!game.metadata.topic.trim()) return 'Chủ đề còn trống.'
  if (!game.content.instruction.trim()) return 'Lời dặn còn trống.'
  for (const index of game.content.rounds.keys()) {
    const problem = roundProblem(game, index)
    if (problem) return `Câu ${index + 1}: ${problem}`
  }
  return null
}

export function roundProblem(game: CpfGame, index: number): string | null {
  const round = game.content.rounds[index]
  if (!round.prompt.trim()) return 'câu hỏi còn trống.'
  if ([...round.choices, ...(round.zones ?? [])].some((item) => !item.label.trim())) return 'có đáp án hoặc nhóm chưa ghi chữ.'
  if (repeated(round.choices) || repeated(round.zones ?? [])) return 'có hai đáp án hoặc hai nhóm trùng chữ.'
  if (round.task === 'SORT') return null
  const correct = correctIds(game.answerKey.rounds[index]).length
  if (correct === 0) return 'chưa chọn đáp án đúng.'
  return round.task === 'PICK_ALL' && correct >= round.choices.length ? 'cần ít nhất một đáp án sai.' : null
}

// Đổi thứ tự câu: đáp án đi theo câu (máy chủ so theo vị trí).
export function moveRound(game: CpfGame, from: number, to: number): CpfGame {
  const move = <T,>(items: T[]) => {
    const next = [...items]
    next.splice(to, 0, ...next.splice(from, 1))
    return next
  }
  return renumber({ ...game, content: { ...game.content, rounds: move(game.content.rounds) }, answerKey: { rounds: move(game.answerKey.rounds) } })
}
