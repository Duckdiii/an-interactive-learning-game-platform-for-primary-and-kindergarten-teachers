import { useCallback, useEffect, useRef, useState } from 'react'
import { speechLangFor, speechRateFor } from '../../utils/speechLang'
import { postGenerateNarrationFeedback, postGenerateNarrationPreview } from '../../api/gamesApi'
import type { Subject } from '../../types/game-dsl.types'
import { hasSourceAudio } from '../../utils/audioUrl'
import { beginNarration } from '../../games/common/narrationActivity'

export interface PlayTestQuestionNarration {
  gameId: string
  audioText: string
  audioUrl: string
}

export interface PlayTestNarrationQuestion {
  id: string
  audioText?: string
  audioUrl?: string
  saved?: boolean
}

interface UsePlayTestNarrationAudioOptions {
  enabled: boolean
  gameId?: string
  subject?: Subject
  questionKey: string
  question?: PlayTestNarrationQuestion
  narration?: PlayTestQuestionNarration
  answered: boolean
  isCorrect: boolean | null
}

const FEEDBACK_LOAD_ERROR = 'Không tải được giọng đọc phản hồi. Kết quả vẫn hiển thị bằng chữ.'
const PLAYBACK_ERROR = 'Không phát được lời đọc. Trò chơi vẫn dùng được; bạn có thể chọn nghe lại.'
// The correct-answer chime lasts 539 ms. Leave its tail clear of the first syllable.
const CORRECT_CHIME_MS = 550
const ENGLISH_CORRECT_SPEECH_RATE = 0.85
const QUESTION_AUDIO_START_DELAY_MS = 500

export function usePlayTestNarrationAudio({ enabled, gameId, subject = 'VIETNAMESE', questionKey, question, narration, answered,
  isCorrect }: UsePlayTestNarrationAudioOptions) {
  const [feedback, setFeedback] = useState<{ key: string; urls?: { correctAudioUrl: string; wrongAudioUrl: string }; error?: string }>()
  const [playbackError, setPlaybackError] = useState<string>()
  const [retryVersion, setRetryVersion] = useState(0)
  const feedbackKey = enabled && gameId ? JSON.stringify([gameId, subject, retryVersion]) : undefined
  const currentFeedback = feedback?.key === feedbackKey ? feedback : undefined
  const feedbackUrls = currentFeedback?.urls
  const feedbackError = currentFeedback?.error
  const feedbackLoading = Boolean(feedbackKey && !currentFeedback)
  const correctSpeechRate = subject === 'ENGLISH' ? ENGLISH_CORRECT_SPEECH_RATE : 1
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const releaseAudio = useRef<(() => void) | undefined>(undefined)
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const requestRef = useRef<{ key: string; promise: ReturnType<typeof postGenerateNarrationFeedback> } | null>(null)

  const stopCurrentAudio = useCallback(() => {
    const audio = audioRef.current
    audioRef.current = null
    releaseAudio.current?.()
    releaseAudio.current = undefined
    if (!audio) return
    audio.onended = null
    audio.onerror = null
    audio.pause()
    audio.currentTime = 0
  }, [])

  const playUrl = useCallback(async (url: string, rate = 1) => {
    stopCurrentAudio()
    const audio = new Audio(url)
    audio.playbackRate = rate
    audioRef.current = audio
    const finish = () => {
      if (audioRef.current !== audio) return
      releaseAudio.current?.()
      releaseAudio.current = undefined
      audioRef.current = null
    }
    audio.onended = finish
    audio.onerror = () => {
      if (audioRef.current !== audio) return
      finish()
      setPlaybackError(PLAYBACK_ERROR)
    }
    try {
      await audio.play()
      if (audioRef.current === audio) {
        releaseAudio.current = beginNarration()
        setPlaybackError(undefined)
      }
    } catch {
      if (audioRef.current === audio) {
        finish()
        setPlaybackError(PLAYBACK_ERROR)
      }
    }
  }, [stopCurrentAudio])

  useEffect(() => {
    if (!feedbackKey || !gameId) return

    let active = true
    const key = feedbackKey
    let promise = requestRef.current?.key === key ? requestRef.current.promise : undefined
    if (!promise) {
      promise = postGenerateNarrationFeedback(gameId)
      requestRef.current = { key, promise }
    }
    promise.then((result) => {
      if (active) setFeedback({ key, urls: result })
    }).catch(() => {
      if (requestRef.current?.promise === promise) requestRef.current = null
      if (active) setFeedback({ key, error: FEEDBACK_LOAD_ERROR })
    })

    return () => { active = false }
  }, [feedbackKey, gameId])

  const localUrl = question && narration
      && narration.gameId === gameId
      && narration.audioText === question.audioText
      && Boolean(question.audioText?.trim())
    ? narration.audioUrl
    : undefined

  const id = question?.id
  const text = question?.audioText
  const sourceUrl = hasSourceAudio(question?.audioUrl) ? question?.audioUrl?.trim() : undefined
  const narrationKey = gameId && id && text?.trim() && question?.saved && !sourceUrl && !localUrl
    ? JSON.stringify([gameId, id, text]) : undefined
  const requestKey = enabled ? narrationKey : undefined
  const [loaded, setLoaded] = useState<{ key: string; url?: string }>()
  useEffect(() => {
    if (!requestKey || !gameId || !id) return
    const controller = new AbortController()
    postGenerateNarrationPreview(gameId, id, controller.signal).then(({ audioUrl }) => {
      if (!controller.signal.aborted) setLoaded({ key: requestKey, url: audioUrl })
    }).catch(() => {
      if (!controller.signal.aborted) setLoaded({ key: requestKey })
    })
    return () => controller.abort()
  }, [requestKey, gameId, id])
  const questionAudioUrl = sourceUrl || localUrl || (loaded?.key === narrationKey ? loaded?.url : undefined)
  // Giọng đọc từ máy chủ tải lỗi thì đọc câu hỏi bằng giọng của trình duyệt để lớp vẫn nghe được.
  const loadFailed = Boolean(requestKey && loaded?.key === requestKey && !questionAudioUrl)
  const canSpeak = loadFailed && Boolean(text?.trim()) && typeof globalThis.speechSynthesis !== 'undefined'
    && typeof SpeechSynthesisUtterance !== 'undefined'
  const speakQuestion = useCallback(() => {
    if (!text?.trim()) return
    globalThis.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = speechLangFor(text, subject === 'ENGLISH' ? 'en-US' : 'vi-VN')
    utterance.rate = speechRateFor(utterance.lang)
    const release = beginNarration()
    utterance.onend = utterance.onerror = release
    globalThis.speechSynthesis.speak(utterance)
  }, [text, subject])
  const questionStatus = requestKey && !answered && !questionAudioUrl
    ? loadFailed
      ? canSpeak
        ? 'Giọng đọc máy chủ chưa tải được, đang đọc bằng giọng của trình duyệt.'
        : 'Không tải được giọng đọc câu hỏi. Hãy mở lại Chơi thử để thử lại.'
      : 'Đang tải giọng đọc câu hỏi…'
    : undefined

  useEffect(() => {
    if (!enabled || answered || !canSpeak) return
    const timeout = setTimeout(speakQuestion, QUESTION_AUDIO_START_DELAY_MS)
    return () => {
      clearTimeout(timeout)
      globalThis.speechSynthesis?.cancel()
    }
  }, [enabled, questionKey, answered, canSpeak, speakQuestion])

  useEffect(() => {
    if (!enabled || answered || !questionAudioUrl) return
    const timeout = setTimeout(() => void playUrl(questionAudioUrl), QUESTION_AUDIO_START_DELAY_MS)
    return () => {
      clearTimeout(timeout)
      stopCurrentAudio()
    }
  }, [enabled, questionKey, answered, questionAudioUrl, playUrl, stopCurrentAudio])

  const feedbackUrl = answered && isCorrect !== null
    ? isCorrect ? feedbackUrls?.correctAudioUrl : feedbackUrls?.wrongAudioUrl
    : undefined

  useEffect(() => {
    if (!enabled || !feedbackUrl) return
    feedbackTimer.current = setTimeout(
      () => void playUrl(feedbackUrl, isCorrect ? correctSpeechRate : 1),
      isCorrect ? CORRECT_CHIME_MS : 0,
    )
    return () => {
      clearTimeout(feedbackTimer.current)
      stopCurrentAudio()
    }
  }, [enabled, questionKey, answered, isCorrect, feedbackUrl, correctSpeechRate, playUrl, stopCurrentAudio])

  useEffect(() => () => stopCurrentAudio(), [enabled, questionKey, stopCurrentAudio])

  const replayQuestion = useCallback(() => {
    if (!enabled) return
    clearTimeout(feedbackTimer.current)
    if (questionAudioUrl) void playUrl(questionAudioUrl)
    else if (canSpeak) speakQuestion()
  }, [enabled, questionAudioUrl, playUrl, canSpeak, speakQuestion])

  const replayFeedback = useCallback(() => {
    clearTimeout(feedbackTimer.current)
    if (feedbackUrl) void playUrl(feedbackUrl, isCorrect ? correctSpeechRate : 1)
  }, [feedbackUrl, isCorrect, correctSpeechRate, playUrl])

  const retryFeedback = useCallback(() => setRetryVersion((version) => version + 1), [])

  return {
    playPairFeedback: (correct: boolean) => {
      if (feedbackUrls) void playUrl(correct ? feedbackUrls.correctAudioUrl : feedbackUrls.wrongAudioUrl,
        correct ? correctSpeechRate : 1)
    },
    questionStatus,
    questionAudioAvailable: Boolean(questionAudioUrl) || canSpeak,
    feedbackAvailable: Boolean(feedbackUrls),
    feedbackLoading,
    feedbackError,
    playbackError,
    replayQuestion,
    replayFeedback,
    retryFeedback,
  }
}
