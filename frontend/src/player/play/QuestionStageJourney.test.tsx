import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { PROFILES } from '../profile/profiles'
import type { PlayerApi } from '../api'
import type { AnswerResult, StudentGame } from '../../types/game-student.types'
import type { AnyPlayableRenderer } from '../renderers'
import { ThemeContextObject } from '../theme/themeContextObject'
import { THEMES } from '../theme/themes'
import QuestionStage from './QuestionStage'

const hint = vi.hoisted(() => ({ shown: false }))
vi.mock('./useHint', () => ({ useHint: () => hint.shown }))
vi.mock('../audio/useAutoReadPrompt', () => ({ useAutoReadPrompt: () => undefined }))
vi.mock('../../games/common/useQuestionAudio', () => ({ useQuestionAudio: () => () => undefined }))
vi.mock('../profile/useUiProfile', () => ({ useUiProfile: () => PROFILES.be }))
vi.mock('./usePlayerHotkeys', () => ({ usePlayerHotkeys: () => undefined }))
vi.mock('../shells/PlayerShell', () => ({
  default: ({ children, mascot, answered, cheer, voice }: { children: ReactNode; mascot?: ReactNode; answered?: boolean; cheer?: boolean; voice?: boolean }) => (
    <div data-voice={String(voice)} data-answered={String(answered)} data-cheer={String(cheer)}><div data-testid="mascot">{mascot}</div>{children}</div>
  ),
}))

const Renderer = (() => <button>Chạm</button>) as AnyPlayableRenderer
const question = { id: 'q', timeLimitSeconds: 30, points: 10, questionText: '?', options: [] } as unknown as StudentGame['questions'][number]
const stage = (result: AnswerResult | null, silentMascot?: boolean) => (
  <ThemeContextObject.Provider value={THEMES.get('farm')!}>
    <QuestionStage gameType="VISUAL_CLOZE" api={{} as PlayerApi} sessionId="s" title="t" question={question} Renderer={Renderer}
      progress={{ current: 3, total: 5 }} score={0} streak={0} result={result} isLast={false} autoRead={false}
      onAnswered={() => undefined} onNext={() => undefined} silentMascot={silentMascot} />
  </ThemeContextObject.Provider>
)

it('advances the journey even on a wrong answer, and the mascot still waves after the child has touched the screen', () => {
  const view = render(stage(null))
  const shell = () => view.container.querySelector('[data-answered]')
  expect(shell()).toHaveAttribute('data-answered', 'false')

  fireEvent.pointerDown(screen.getByRole('button', { name: 'Chạm' }))
  expect(screen.getByTestId('mascot').firstElementChild).toHaveClass('mascot-hop')
  hint.shown = true
  view.rerender(stage(null))
  expect(screen.getByTestId('mascot').firstElementChild).toHaveClass('mascot-wave')

  hint.shown = false
  view.rerender(stage({ status: 'INCORRECT', isCorrect: false, retryable: false, pointsEarned: 0, totalScore: 0, correctAnswer: null } as AnswerResult))
  expect(shell()).toHaveAttribute('data-answered', 'true')
  expect(shell()).toHaveAttribute('data-cheer', 'false')
})

it('keeps the mascot silent in a live room, so a whole class of phones does not talk at once', () => {
  const view = render(stage(null))
  expect(view.container.querySelector('[data-voice]')).toHaveAttribute('data-voice', 'true')
  view.rerender(stage(null, true))
  expect(view.container.querySelector('[data-voice]')).toHaveAttribute('data-voice', 'false')
})
