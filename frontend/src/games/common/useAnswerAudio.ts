import { feedbackSound } from '../../services/pipeline/soundCatalog'
import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
import { Howl } from 'howler'
import { audioSource } from '../../services/pipeline/audioSource'
import { howlNarration } from './narrationActivity'

/** One verdict channel: a quick retry replaces the previous spoken feedback. */
export const CloudFeedbackContext = createContext(false)
export const TrackAnswerAudioContext = createContext<((isPlaying: () => boolean) => void) | undefined>(undefined)

export function useAnswerAudio() {
  const cloudFeedback = useContext(CloudFeedbackContext)
  const trackAnswerAudio = useContext(TrackAnswerAudioContext)
  const clips = useRef<{ correct: Howl; wrong: Howl } | null>(null)
  useEffect(() => {
    const correct = howlNarration()
    const wrong = howlNarration()
    const pair = {
      correct: new Howl({ src: [audioSource(feedbackSound('answer-correct'))], html5: true, rate: 0.85, ...correct.events }),
      wrong: new Howl({ src: [audioSource(feedbackSound('answer-try-again'))], html5: true, ...wrong.events }),
    }
    clips.current = pair
    return () => {
      clips.current = null
      correct.dispose()
      wrong.dispose()
      pair.correct.unload()
      pair.wrong.unload()
    }
  }, [])
  return useCallback((isCorrect: boolean) => {
    const pair = clips.current
    if (!pair || cloudFeedback) return
    try {
      pair.correct.stop()
      pair.wrong.stop()
      const clip = isCorrect ? pair.correct : pair.wrong
      const id = clip.play()
      trackAnswerAudio?.(() => clip.playing(id))
    } catch { /* Unavailable audio must not change a grading result. */ }
  }, [cloudFeedback, trackAnswerAudio])
}
