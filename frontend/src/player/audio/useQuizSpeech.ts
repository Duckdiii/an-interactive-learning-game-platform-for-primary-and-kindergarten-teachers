import { useCallback, useEffect, useRef } from 'react'
import { beginNarration } from '../../games/common/narrationActivity'
import type { PlayerApi } from '../api/PlayerApi'

export function useQuizSpeech(api: PlayerApi, sessionId: string, questionId: string) {
  const active = useRef<AbortController | null>(null)
  const stop = useCallback(() => {
    active.current?.abort()
    active.current = null
  }, [])
  useEffect(() => stop, [stop, sessionId, questionId])

  async function play(part: 'prompt' | 'options', fallback: () => void) {
    stop()
    if (!api.getQuizAudio) return fallback()
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    const fail = () => {
      if (signal.aborted) return
      stop()
      fallback()
    }
    try {
      const result = await api.getQuizAudio(sessionId, questionId, part, signal)
      if (signal.aborted) return
      const urls = Array.isArray(result) ? result : [URL.createObjectURL(result)]
      if (!urls.length || urls.some(url => !url)) return fail()
      const audio = new Audio()
      const finish = beginNarration()
      let gap: ReturnType<typeof setTimeout> | undefined
      signal.addEventListener('abort', () => {
        clearTimeout(gap)
        audio.onended = audio.onerror = null
        audio.pause()
        if (!Array.isArray(result)) URL.revokeObjectURL(urls[0])
        finish()
      }, { once: true })
      let index = 0
      const next = () => {
        if (signal.aborted) return
        if (index === urls.length) return stop()
        audio.src = urls[index++]
        void audio.play().catch(fail)
      }
      audio.onerror = fail
      audio.onended = () => {
        if (index === urls.length) stop()
        else gap = setTimeout(next, 300)
      }
      next()
    } catch {
      fail()
    }
  }
  return { play, stop }
}
