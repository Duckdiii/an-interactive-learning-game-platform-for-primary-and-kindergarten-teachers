import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CpfGame } from '../../types/cpf-game.types'
import CpfRenderer from './CpfRenderer'
import type { CpfCheckResult } from './cpfEngine'
import { soundBus } from '../common/sound'
import * as orchardCues from '../common/orchardCues'
import { CPF_MUSIC_BUTTON } from './cpfLayout'
import { CPF_MUSIC_DUCKED_VOLUME, CPF_MUSIC_VOLUME } from './cpfMusic'
import { buildInstances } from './cpfScene'

// jsdom không có Canvas: mock react-konva thành DOM; Layer giữ lại handler con trỏ để test bấm theo tọa độ sân khấu.
type Handler = (e: unknown) => void
const layer: { down?: Handler; move?: Handler; up?: Handler } = {}
vi.mock('react-konva', () => {
  const Box = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
  return {
    Stage: Box,
    Layer: ({ children, onPointerDown, onPointerMove, onPointerUp }: { children?: React.ReactNode; onPointerDown?: Handler; onPointerMove?: Handler; onPointerUp?: Handler }) => {
      layer.down = onPointerDown
      layer.move = onPointerMove
      layer.up = onPointerUp
      return <div>{children}</div>
    },
    Group: Box,
    Rect: () => null,
    Circle: () => null,
    Line: () => null,
    Star: () => null,
    Image: () => null,
    Text: ({ text }: { text?: string }) => <span>{text}</span>,
  }
})
vi.mock('use-image', () => ({ default: () => [undefined] }))
const speak = vi.fn()
const music = vi.hoisted(() => ({ play: vi.fn(), pause: vi.fn(), volume: vi.fn() }))
vi.mock('howler', () => ({
  Howl: class {
    play = music.play
    pause = music.pause
    playing = () => false
    volume = music.volume
    on = vi.fn()
    once = vi.fn()
    unload = vi.fn()
  },
}))
vi.mock('../../services/pipeline/assetBank', () => ({ speakVietnamese: (text: string, onEnd?: () => void) => speak(text, onEnd) }))
// Tiếng vật thật có test riêng (cpfObjectSound.test.ts); ở đây chỉ kiểm renderer gọi đúng tiếng và cho phản hồi đi sau.
const objectSound = vi.hoisted(() => vi.fn((url: string | null) => url !== null))
const stopObject = vi.hoisted(() => vi.fn())
vi.mock('./cpfObjectSound', () => ({ playObjectSound: objectSound, stopObjectSound: stopObject }))

const EXAMPLES_DIR = join(__dirname, '../../../../backend/src/test/resources/cpf-examples')
const load = (name: string) => JSON.parse(readFileSync(join(EXAMPLES_DIR, `${name}.json`), 'utf8')) as CpfGame

const pointerAt = (x: number, y: number) => ({
  target: { getStage: () => ({ getPointerPosition: () => ({ x, y }), scaleX: () => 1, scaleY: () => 1 }) },
})

/** Bấm vào giữa lựa chọn `choiceId` của màn đầu (vị trí lúc dựng, vòng chuyển động không chạy vì timer giả). */
async function tapChoice(game: CpfGame, choiceId: string) {
  const inst = buildInstances(game, 0).find((i) => i.choiceId === choiceId)!
  await act(async () => {
    layer.down?.(pointerAt(inst.x + inst.w / 2, inst.y + inst.h / 2))
    layer.up?.(pointerAt(inst.x + inst.w / 2, inst.y + inst.h / 2))
  })
}

/** Kéo lựa chọn `choiceId` của màn đầu thả vào giữa nhóm `zoneId`. */
async function dragTo(game: CpfGame, choiceId: string, zoneId: string) {
  const insts = buildInstances(game, 0)
  const item = insts.find((i) => i.choiceId === choiceId)!
  const zone = insts.find((i) => i.zoneId === zoneId)!
  await act(async () => {
    layer.down?.(pointerAt(item.x + item.w / 2, item.y + item.h / 2))
    layer.move?.(pointerAt(zone.x + zone.w / 2, zone.y + zone.h / 2))
    layer.up?.(pointerAt(zone.x + zone.w / 2, zone.y + zone.h / 2))
  })
}

describe('CpfRenderer: vật tiến về đích', () => {
  it('có đường đua và cờ đích để trẻ hiểu vật đang chạy đi đâu; game không đua thì không vẽ', () => {
    const race = render(<CpfRenderer game={load('race-multiplication')} mode="preview" />)
    expect(screen.getByText('🏁')).toBeInTheDocument()
    race.unmount()
    render(<CpfRenderer game={load('archery-addition')} mode="preview" />)
    expect(screen.queryByText('🏁')).not.toBeInTheDocument()
  })
})

describe('CpfRenderer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    speak.mockClear()
    music.play.mockClear()
    music.pause.mockClear()
    music.volume.mockClear()
  })

  it('preview: vẽ câu hỏi màn 1, bộ đếm màn và nhãn các lựa chọn', () => {
    const game = load('catch-even-apples')
    render(<CpfRenderer mode="preview" game={game} />)

    expect(screen.getAllByText(game.content.rounds[0].prompt).length).toBeGreaterThan(0)
    expect(screen.getByText(`1/${game.content.rounds.length}`)).toBeInTheDocument()
    for (const choice of game.content.rounds[0].choices) expect(screen.getByText(choice.label)).toBeInTheDocument()
  })

  it('preview PICK_ONE: chạm sai thì chưa sang màn, chỉ đáp án đúng 1,5 giây rồi mới sang', async () => {
    const game = load('race-multiplication')
    render(<CpfRenderer mode="preview" game={game} />)

    await tapChoice(game, 'c1')
    expect(screen.getByText(`1/${game.content.rounds.length}`)).toBeInTheDocument()

    await act(async () => {
      vi.advanceTimersByTime(1500)
    })
    expect(screen.getByText(`2/${game.content.rounds.length}`)).toBeInTheDocument()
  })

  it('sang màn nào cũng chạy lại hiệu ứng chuyển cảnh, chỉ trên khung Stage (pháo giấy fixed nằm ngoài)', async () => {
    const game = load('race-multiplication')
    render(<CpfRenderer mode="preview" game={game} />)
    const scene = screen.getByTestId('cpf-scene')
    const removeSpy = vi.spyOn(scene.classList, 'remove')
    expect(scene).not.toHaveClass('question-in')
    const total = game.content.rounds.length

    // Chơi hết các màn (đúng thì sang ngay, sai thì sang sau 1,5 giây), kể cả màn hình hoàn thành.
    for (let shown = 2; shown <= total + 1; shown++) {
      await tapChoice(game, 'c1')
      await act(async () => {
        vi.advanceTimersByTime(1500)
      })
      if (shown <= total) expect(screen.getByText(`${shown}/${total}`)).toBeInTheDocument()
    }
    expect(screen.getAllByText('Hoàn thành! Bé giỏi quá!').length).toBeGreaterThan(0)
    // Mỗi lần sang màn gỡ lớp rồi gắn lại; thiếu bước gỡ thì từ lần thứ hai hoạt ảnh không chạy lại.
    expect(removeSpy.mock.calls.filter(([name]) => name === 'question-in')).toHaveLength(total)
    expect(scene).toHaveClass('question-in')
    // Pháo giấy (fixed, phủ cả màn hình) không nằm trong khung đang trượt.
    const confetti = screen.getByTestId('confetti-canvas')
    expect(scene.contains(confetti)).toBe(false)
  })

  it('review: đổi màn xem lại thì không có hiệu ứng chuyển cảnh', () => {
    const game = load('race-multiplication')
    const { rerender } = render(<CpfRenderer mode="review" game={game} roundIndex={0} />)
    rerender(<CpfRenderer mode="review" game={game} roundIndex={1} />)
    expect(screen.getByText(`2/${game.content.rounds.length}`)).toBeInTheDocument()
    expect(screen.getByTestId('cpf-scene')).not.toHaveClass('question-in')
  })

  it('play: chấm qua onAnswered (không dùng answerKey) và sang màn khi đúng', async () => {
    const { answerKey: _hidden, ...student } = load('race-multiplication')
    const onAnswered = vi.fn().mockResolvedValue({ isCorrect: true, correctChoiceIds: ['c2'] })
    render(<CpfRenderer mode="play" game={student} onAnswered={onAnswered} />)

    await tapChoice(student as CpfGame, 'c2')

    expect(onAnswered).toHaveBeenCalledWith({ roundId: 'r1', choiceId: 'c2', zoneId: undefined })
    expect(screen.getByText(`2/${student.content.rounds.length}`)).toBeInTheDocument()
  })

  it('play: chấm lỗi (mất mạng) thì không tính sai, vẫn ở màn đó', async () => {
    const { answerKey: _hidden, ...student } = load('race-multiplication')
    const onAnswered = vi.fn().mockRejectedValue(new Error('offline'))
    render(<CpfRenderer mode="play" game={student} onAnswered={onAnswered} />)

    await tapChoice(student as CpfGame, 'c1')
    await act(async () => {
      vi.advanceTimersByTime(2000)
    })

    expect(onAnswered).toHaveBeenCalledTimes(1)
    expect(screen.getByText(`1/${student.content.rounds.length}`)).toBeInTheDocument()
    // Không bị kẹt "đang chấm": chạm lại vẫn gửi chấm.
    await tapChoice(student as CpfGame, 'c1')
    expect(onAnswered).toHaveBeenCalledTimes(2)
  })

  it('play: Backend chấm sai thì chỉ đáp án đúng 1,5 giây rồi sang màn', async () => {
    const { answerKey: _hidden, ...student } = load('race-multiplication')
    const onAnswered = vi.fn().mockResolvedValue({ isCorrect: false, correctChoiceIds: ['c2'] })
    render(<CpfRenderer mode="play" game={student} onAnswered={onAnswered} />)

    await tapChoice(student as CpfGame, 'c1')
    expect(screen.getByText(`1/${student.content.rounds.length}`)).toBeInTheDocument()
    await act(async () => {
      vi.advanceTimersByTime(1500)
    })

    expect(screen.getByText(`2/${student.content.rounds.length}`)).toBeInTheDocument()
  })

  it('play: chạm vào dải HUD (ngoài nút nghe lại) không chọn vật nào', async () => {
    const { answerKey: _hidden, ...student } = load('race-multiplication')
    const onAnswered = vi.fn().mockResolvedValue({ isCorrect: true, correctChoiceIds: ['c2'] })
    render(<CpfRenderer mode="play" game={student} onAnswered={onAnswered} />)
    const sign = buildInstances(student as CpfGame, 0).find((i) => i.choiceId === 'c2')!

    await act(async () => {
      layer.down?.(pointerAt(sign.x + sign.w / 2, 60))
    })

    expect(onAnswered).not.toHaveBeenCalled()
    expect(speak).not.toHaveBeenCalled()
  })

  it('nhạc nền: play bật sẵn, chạm nút thì tắt; preview tắt sẵn; review không có nút', async () => {
    const { answerKey: _hidden, ...student } = load('race-multiplication')
    const { unmount } = render(<CpfRenderer mode="play" game={student} onAnswered={vi.fn()} />)
    expect(screen.getByText('🎵')).toBeInTheDocument()
    expect(music.play).toHaveBeenCalled()

    await act(async () => {
      layer.down?.(pointerAt(CPF_MUSIC_BUTTON.x + CPF_MUSIC_BUTTON.size / 2, CPF_MUSIC_BUTTON.y + CPF_MUSIC_BUTTON.size / 2))
    })
    expect(screen.getByText('🔇')).toBeInTheDocument()
    expect(music.pause).toHaveBeenCalled()
    unmount()

    const game = load('race-multiplication')
    music.play.mockClear()
    const preview = render(<CpfRenderer mode="preview" game={game} />)
    expect(screen.getByText('🔇')).toBeInTheDocument()
    expect(music.play).not.toHaveBeenCalled()
    preview.unmount()

    render(<CpfRenderer mode="review" game={game} />)
    expect(screen.queryByText('🔇')).not.toBeInTheDocument()
    expect(screen.queryByText('🎵')).not.toBeInTheDocument()
  })

  it('nhạc nhỏ lại khi đọc đề; lời cũ bị cắt ngang báo xong muộn không làm nhạc to lại khi câu mới còn đọc', async () => {
    const { answerKey: _hidden, ...student } = load('race-multiplication')
    render(<CpfRenderer mode="play" game={student} onAnswered={vi.fn()} />)
    const replay = async () => act(async () => layer.down?.(pointerAt(40, 40)))

    await replay()
    await replay()
    expect(music.volume.mock.calls).toEqual([[CPF_MUSIC_DUCKED_VOLUME], [CPF_MUSIC_DUCKED_VOLUME]])
    const [first, second] = speak.mock.calls.map((c) => c[1] as () => void)
    act(() => first())
    expect(music.volume).toHaveBeenLastCalledWith(CPF_MUSIC_DUCKED_VOLUME)
    act(() => second())
    expect(music.volume).toHaveBeenLastCalledWith(CPF_MUSIC_VOLUME)
  })

  it('preview SORT: thả sai nhóm không xong màn; thả đúng hết các vật thì hoàn thành', async () => {
    const game = load('sort-land-water-animals')
    const cue = vi.spyOn(orchardCues, 'playOrchardCue')
    const correct = vi.spyOn(soundBus, 'playCorrect').mockImplementation(() => {})
    render(<CpfRenderer mode="preview" game={game} />)

    await dragTo(game, 'c1', 'z2')
    expect(screen.queryByText('Hoàn thành! Bé giỏi quá!')).not.toBeInTheDocument()

    for (const [choice, zone] of [['c1', 'z1'], ['c2', 'z2'], ['c3', 'z1'], ['c4', 'z2']]) await dragTo(game, choice, zone)

    expect(screen.getByText('Hoàn thành! Bé giỏi quá!')).toBeInTheDocument()
    expect(cue).not.toHaveBeenCalledWith('finish')
    await act(async () => { vi.advanceTimersByTime(350) })
    expect(correct).toHaveBeenCalledTimes(4)
    expect(cue).not.toHaveBeenCalledWith('finish')
    await act(async () => { vi.advanceTimersByTime(550) })
    expect(cue).toHaveBeenLastCalledWith('finish')
    correct.mockRestore()
    cue.mockRestore()
  })

  it('thả sai con mèo vẫn kêu tiếng mèo trước, tiếng sai nhẹ nhàng đi sau; con cá không có tiếng thì phản hồi ngay', async () => {
    const game = load('sort-land-water-animals')
    const wrong = vi.spyOn(orchardCues, 'playOrchardCue').mockImplementation(() => {})
    const correct = vi.spyOn(soundBus, 'playCorrect').mockImplementation(() => {})
    render(<CpfRenderer mode="preview" game={game} />)

    await dragTo(game, 'c1', 'z2')
    expect(objectSound).toHaveBeenLastCalledWith('/assets/sfx/objects/object-cat.mp3')
    expect(wrong).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(400)
    })
    expect(wrong).toHaveBeenCalledExactlyOnceWith('retry')

    await dragTo(game, 'c2', 'z2')
    expect(objectSound).toHaveBeenLastCalledWith(null)
    expect(correct).toHaveBeenCalledTimes(1)
    wrong.mockRestore()
    correct.mockRestore()
  })

  it('rời game ngay sau khi thả: tiếng phản hồi đang chờ bị hủy và tiếng vật dừng', async () => {
    const game = load('sort-land-water-animals')
    const wrong = vi.spyOn(orchardCues, 'playOrchardCue').mockImplementation(() => {})
    const { unmount } = render(<CpfRenderer mode="preview" game={game} />)

    await dragTo(game, 'c1', 'z2')
    unmount()
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(wrong).not.toHaveBeenCalled()
    expect(stopObject).toHaveBeenCalled()
    wrong.mockRestore()
  })

  it('play: Backend chấm lâu hơn nhịp chờ thì tiếng phản hồi phát ngay khi có kết quả', async () => {
    const { answerKey: _hidden, ...student } = load('sort-land-water-animals')
    const correct = vi.spyOn(soundBus, 'playCorrect').mockImplementation(() => {})
    const onAnswered = vi.fn(() => new Promise<CpfCheckResult>((resolve) => setTimeout(() => resolve({ isCorrect: true }), 500)))
    render(<CpfRenderer mode="play" game={student} onAnswered={onAnswered} />)

    await dragTo(student as CpfGame, 'c1', 'z1')
    expect(objectSound).toHaveBeenLastCalledWith('/assets/sfx/objects/object-cat.mp3')
    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(correct).toHaveBeenCalledTimes(1)
    correct.mockRestore()
  })

  it('review: mở đúng màn được chỉ định và vẫn nghe lại được câu hỏi dù đang khóa', async () => {
    const game = load('race-multiplication')
    render(<CpfRenderer mode="review" game={game} roundIndex={1} />)

    expect(screen.getAllByText(game.content.rounds[1].prompt).length).toBeGreaterThan(0)
    await act(async () => {
      layer.down?.(pointerAt(40, 40))
    })
    expect(speak).toHaveBeenCalledWith(game.content.rounds[1].prompt, expect.any(Function))
  })
})
