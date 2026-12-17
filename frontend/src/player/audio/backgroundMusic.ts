import { watchNarration } from '../../games/common/narrationActivity'

/** Nhạc nền nhẹ tự sinh bằng Web Audio (không cần file, không vướng bản quyền): giai điệu ngũ cung đô trưởng lặp lại, âm lượng nhỏ. */

// Ngũ cung C D E G A: không có nốt chói tai nên ghép ngẫu nhiên vẫn êm.
const SCALE_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]
const MELODY = [0, 2, 4, 2, 3, 4, 2, 1, 0, 2, 3, 5, 4, 3, 2, 0]
const NOTE_SECONDS = 0.6
const VOLUME = 0.1
// Giữ mức nhạc dưới giọng đọc như trước khi tăng âm lượng nền.
const DUCKED_GAIN = 0.125

export interface BackgroundMusic {
  start: () => void
  stop: () => void
}

export function createBackgroundMusic(): BackgroundMusic {
  let context: AudioContext | null = null
  let timer: ReturnType<typeof setInterval> | null = null
  let stopWatching: (() => void) | undefined
  let step = 0

  const playNote = (ctx: AudioContext, output: GainNode) => {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime

    oscillator.type = 'sine'
    oscillator.frequency.value = SCALE_HZ[MELODY[step % MELODY.length]]
    // Vào nhẹ, tắt dần để không có tiếng "tách".
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(VOLUME, now + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + NOTE_SECONDS * 0.95)
    oscillator.connect(gain).connect(output)
    oscillator.start(now)
    oscillator.stop(now + NOTE_SECONDS)
    step += 1
  }

  return {
    start() {
      if (timer !== null) return
      const Ctor = globalThis.AudioContext
      if (Ctor === undefined) return
      context ??= new Ctor()
      const ctx = context
      const output = ctx.createGain()
      output.connect(ctx.destination)
      stopWatching = watchNarration((reading) => {
        output.gain.setTargetAtTime(reading ? DUCKED_GAIN : 1, ctx.currentTime, reading ? 0.025 : 0.12)
      })
      void ctx.resume().catch(() => undefined)
      playNote(ctx, output)
      timer = setInterval(() => playNote(ctx, output), NOTE_SECONDS * 1000)
    },
    stop() {
      if (timer !== null) clearInterval(timer)
      timer = null
      stopWatching?.()
      stopWatching = undefined
      void context?.close().catch(() => undefined)
      context = null
    },
  }
}
