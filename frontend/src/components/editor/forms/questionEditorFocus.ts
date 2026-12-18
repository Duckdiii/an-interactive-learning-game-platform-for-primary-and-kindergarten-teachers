import { cleanMessage } from './issueText'

export type QuestionTab = 'content' | 'settings'

const settingsFields: Record<string, string> = {
  timeLimitSeconds: 'question-settings-time-limit',
  points: 'question-settings-points',
  explanation: 'question-settings-explanation',
  audioText: 'question-settings-audio-text',
  audioUrl: 'question-settings-audio-upload',
  visualPrompt: 'question-settings-visual-prompt',
  imageUrl: 'question-settings-image-upload',
}

const contentFields: Record<string, readonly string[]> = {
  questionText: ['quiz-question-text', 'cloze-image-question', 'odd-image-question'],
  hitRegion: ['spot-target-canvas'],
  sceneImageUrl: ['cloze-image-scene'],
}

export const questionTabForField = (field?: string): QuestionTab =>
  field && Object.hasOwn(settingsFields, field) ? 'settings' : 'content'

export function focusQuestionField(field?: string, message?: string) {
  if (!field) return false
  const option = /^options\[(\d+)\]\.(text|imageUrl|visualPrompt)$/.exec(field)
  const blank = /^blanks\[(\d+)\]\.(x|y|correctOptionId)$/.exec(field)
  const settingsId = Object.hasOwn(settingsFields, field) ? settingsFields[field] : undefined
  const ids = settingsId ? [settingsId] : [...(contentFields[field] ?? [])]
  if (option) {
    const [, index, key] = option
    const prefix = key === 'text' ? 'quiz-option' : key === 'imageUrl' ? 'cloze-image-option-url' : 'cloze-image-option-prompt'
    ids.push(`${prefix}-${index}`)
  }
  if (blank) ids.push(`cloze-image-blank-${blank[2] === 'correctOptionId' ? 'answer' : blank[2]}-${blank[1]}`)
  const panel = document.getElementById(`question-tabpanel-${questionTabForField(field)}`)
  const controls = Array.from(panel?.querySelectorAll<HTMLElement>('[aria-describedby]') ?? [])
  const described = message ? controls.find((control) =>
    control.getAttribute('aria-describedby')?.split(/\s+/).some((id) =>
      document.getElementById(id)?.textContent?.trim() === cleanMessage(message))) : undefined
  const target = ids.map((id) => document.getElementById(id)).find(Boolean)
    ?? (field === 'correctOptionId' ? panel?.querySelector<HTMLElement>('input[name="quiz-correct-option"]') : null)
    ?? (field === 'oddOneOutId' ? panel?.querySelector<HTMLElement>('input[name="odd-image-answer"]') : null)
    ?? described
  if (!target) return false
  for (let details = target.closest('details'); details; details = details.parentElement?.closest('details') ?? null) {
    details.open = true
  }
  if (target instanceof HTMLFieldSetElement) target.tabIndex = -1
  target.focus({ preventScroll: true })
  if (document.activeElement !== target) return false
  target.scrollIntoView?.({ block: 'nearest' })
  return true
}
