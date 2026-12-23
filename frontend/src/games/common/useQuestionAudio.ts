import { useCallback, useEffect, useRef } from 'react'
import { speechLangFor, speechRateFor } from '../../utils/speechLang'
import { Howl } from 'howler'
import { audioSource } from '../../services/pipeline/audioSource'
import { beginNarration, howlNarration } from './narrationActivity'

/**
 * Âm thanh đọc câu hỏi (`audioUrl`) cho nút «Nghe lại». Tạo `Howl` một lần theo `audioUrl` rồi dùng lại cho
 * mọi lần bấm (nút không giới hạn số lần bấm, tạo mới mỗi lần sẽ làm bộ nhớ audio tăng dần); dọn
 * (`unload`) khi đổi câu hoặc đóng component. Nếu có `ttsText`, dùng TTS khi không có URL hoặc file phát lỗi.
 *
 * Trả về hàm `play`: `stop()` trước `play()` để trẻ bấm liên tục thì phát lại từ đầu, không chồng nhiều
 * giọng đọc lên nhau.
 */
interface QuestionAudioOptions {
  autoPlayOnMount?: boolean
  html5?: boolean
  questionId?: string
  ttsText?: string
  ttsLanguage?: string
  speechFallback?: (text: string) => void
}

export function useQuestionAudio(audioUrl: string | undefined, options: QuestionAudioOptions = {}) {
  const audioRef = useRef<Howl | null>(null)
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null)
  const releaseSpeechRef = useRef<(() => void) | undefined>(undefined)
  const failedAudioRef = useRef(false)
  const audioAttemptedRef = useRef(false)
  const autoPlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { speechFallback, autoPlayOnMount = false, html5 = false, questionId, ttsText, ttsLanguage = 'vi-VN' } = options

  const stopSpeech = useCallback(() => {
    if (!speechRef.current) return
    speechRef.current = null
    releaseSpeechRef.current?.()
    releaseSpeechRef.current = undefined
    globalThis.speechSynthesis?.cancel()
  }, [])

  const playSpeech = useCallback(() => {
    if (!ttsText?.trim()) return
    if (speechFallback) return speechFallback(ttsText)
    if (typeof globalThis.speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return
    try {
      const utterance = new SpeechSynthesisUtterance(ttsText)
      utterance.lang = speechLangFor(ttsText, ttsLanguage)
      utterance.rate = speechRateFor(utterance.lang)
      const release = beginNarration()
      stopSpeech()
      releaseSpeechRef.current = release
      utterance.onend = utterance.onerror = () => {
        release()
        if (speechRef.current === utterance) {
          speechRef.current = null
          releaseSpeechRef.current = undefined
        }
      }
      speechRef.current = utterance
      globalThis.speechSynthesis.speak(utterance)
    } catch {
      stopSpeech()
    }
  }, [stopSpeech, ttsText, ttsLanguage, speechFallback])

  useEffect(() => {
    if (!audioUrl && !ttsText?.trim()) return
    let active = true
    failedAudioRef.current = false
    audioAttemptedRef.current = false
    const onLoadError = () => {
      if (!active || failedAudioRef.current || !ttsText?.trim()) return
      failedAudioRef.current = true
      if (audioAttemptedRef.current) playSpeech()
    }
    // A play error can be a temporary autoplay restriction. Keep the file available
    // so the next user gesture can try it again.
    const onPlayError = () => {
      if (active && !failedAudioRef.current && audioAttemptedRef.current) playSpeech()
    }
    const narration = howlNarration()
    const howl = audioUrl ? new Howl({
      src: [audioSource(audioUrl)], ...(html5 ? { html5: true } : {}), ...narration.events,
      onloaderror(id) { narration.events.onloaderror(id); onLoadError() },
      onplayerror(id) { narration.events.onplayerror(id); onPlayError() },
    }) : null
    audioRef.current = howl
    if (autoPlayOnMount) {
      autoPlayTimerRef.current = setTimeout(() => {
        autoPlayTimerRef.current = null
        if (howl && !failedAudioRef.current) { audioAttemptedRef.current = true; howl.play() }
        else playSpeech()
      }, 300)
    }
    return () => {
      active = false
      if (autoPlayTimerRef.current !== null) {
        clearTimeout(autoPlayTimerRef.current)
        autoPlayTimerRef.current = null
      }
      narration.dispose()
      howl?.unload()
      audioRef.current = null
      stopSpeech()
    }
  }, [audioUrl, autoPlayOnMount, html5, questionId, ttsText, playSpeech, stopSpeech])

  const stop = useCallback(() => {
    if (autoPlayTimerRef.current !== null) {
      clearTimeout(autoPlayTimerRef.current)
      autoPlayTimerRef.current = null
    }
    audioAttemptedRef.current = false
    audioRef.current?.stop()
    stopSpeech()
  }, [stopSpeech])

  function play() {
    stop()
    if (audioRef.current && !failedAudioRef.current) {
      audioAttemptedRef.current = true
      audioRef.current.play()
    } else if (!audioUrl || failedAudioRef.current) {
      playSpeech()
    }
  }
  play.stop = stop
  return play
}
