import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SceneContext, sceneFor } from '../common/sceneContext'
import QuizRenderer from './QuizRenderer'
import { mockQuizQuestion } from './QuizRenderer.fixtures'

vi.mock('howler', () => ({ Howl: class { play = vi.fn(); stop = vi.fn(); unload = vi.fn() } }))

afterEach(() => vi.unstubAllGlobals())

it('lớp da nông trại: câu chỉ có lời đọc thì nút "Nghe lại câu hỏi" vẫn đọc bằng giọng máy', () => {
  const speak = vi.fn()
  vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [] })
  vi.stubGlobal('SpeechSynthesisUtterance', class {})
  render(
    <SceneContext.Provider value="kenney-farm">
      <QuizRenderer mode="play" question={{ ...mockQuizQuestion, audioUrl: undefined, audioText: 'Có mấy con mèo' }} onAnswered={vi.fn()} />
    </SceneContext.Provider>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Nghe lại câu hỏi' }))
  expect(speak).toHaveBeenCalled()
})

it('mọi chủ đề đã có hình đều có lớp da ở mọi game, trừ CPF', () => {
  for (const id of ['farm', 'ocean', 'space', 'jungle', 'bee', 'rabbit', 'owl', 'school', 'traffic', 'market']) expect(sceneFor('QUIZ', id)).toBe(`kenney-${id}`)
  expect(sceneFor('QUIZ', 'default')).toBeUndefined()
  expect(sceneFor('MATCHING', 'farm')).toBe('kenney-farm')
  expect(sceneFor('CUSTOM', 'farm')).toBeUndefined()
})
