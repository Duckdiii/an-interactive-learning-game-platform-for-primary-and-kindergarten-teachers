import { beginNarration } from '../../games/common/narrationActivity'
import { speechLangFor, speechRateFor } from '../../utils/speechLang'
import { isPreviewAudioMuted } from '../../utils/preferencesStorage'

/** Đọc lựa chọn đáp án bằng giọng của trình duyệt (speechSynthesis): không gọi TTS máy chủ nên không tốn chi phí. */

/** Chữ của các lựa chọn dạng văn bản (QUIZ); câu không có lựa chọn chữ thì trả mảng rỗng. */
export function textOptionsOf(question: unknown): string[] {
  const options = (question as { options?: unknown } | null)?.options
  if (!Array.isArray(options)) return []

  return options
    .map((option) => (option as { text?: unknown } | null)?.text)
    .filter((text): text is string => typeof text === 'string' && text.trim() !== '')
}

const ORDINALS_VI = ['Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu']
const ORDINALS_EN = ['One', 'Two', 'Three', 'Four', 'Five', 'Six']

/** "Một: A. Hai: B. ..." để trẻ biết đang đọc đáp án nào; quá 6 lựa chọn thì đọc số thường. */
export function optionsSpeechText(options: string[], english: boolean): string {
  const ordinals = english ? ORDINALS_EN : ORDINALS_VI

  return options.map((text, index) => `${ordinals[index] ?? index + 1}: ${text}.`).join(' ')
}

export const speechAvailable = () =>
  typeof globalThis.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'

let releaseSpeech: (() => void) | undefined

export function speakText(text: string, requested: string): boolean {
  if (isPreviewAudioMuted() || !speechAvailable() || text.trim() === '') return false
  const lang = speechLangFor(text, requested)
  const language = lang.split('-')[0].toLowerCase()
  const voice = globalThis.speechSynthesis.getVoices().find(item =>
    item.lang.toLowerCase().split(/[-_]/)[0] === language)
  // The browser can silently substitute its English default when vi-VN is missing.
  if (!voice) return false
  const release = beginNarration()
  try {
    stopSpeech()
    releaseSpeech = release
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = lang
    utterance.rate = speechRateFor(utterance.lang)
    utterance.onend = utterance.onerror = () => {
      release()
      if (releaseSpeech === release) releaseSpeech = undefined
    }
    globalThis.speechSynthesis.speak(utterance)
    return true
  } catch {
    release()
    releaseSpeech = undefined
    return false
  }
}

export function stopSpeech() {
  releaseSpeech?.()
  releaseSpeech = undefined
  if (!speechAvailable()) return
  try {
    globalThis.speechSynthesis.cancel()
  } catch {
    // Không có gì để dừng.
  }
}
