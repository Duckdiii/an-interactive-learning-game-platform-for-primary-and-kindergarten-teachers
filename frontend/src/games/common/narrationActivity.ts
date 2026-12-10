// Nhạc chỉ trở lại khi tất cả nguồn đang đọc đã kết thúc hoặc được dọn.
const active = new Set<symbol>()
const listeners = new Set<(reading: boolean) => void>()

export function watchNarration(listener: (reading: boolean) => void) {
  listeners.add(listener)
  listener(active.size > 0)
  return () => { listeners.delete(listener) }
}

export function beginNarration() {
  const token = Symbol()
  active.add(token)
  if (active.size === 1) listeners.forEach((listener) => listener(true))
  return () => {
    if (active.delete(token) && active.size === 0) listeners.forEach((listener) => listener(false))
  }
}

export function howlNarration() {
  let playback: { id: number; finish: () => void } | undefined
  let disposed = false
  const stop = (id?: number) => {
    if (!playback || (id !== undefined && playback.id !== id)) return
    playback.finish()
    playback = undefined
  }
  return {
    events: {
      onplay(id: number) {
        if (disposed) return
        const previous = playback
        playback = { id, finish: beginNarration() }
        previous?.finish()
      },
      onend: stop,
      onstop: stop,
      onpause: stop,
      onplayerror: stop,
      onloaderror: stop,
    },
    dispose() {
      disposed = true
      playback?.finish()
      playback = undefined
    },
  }
}
