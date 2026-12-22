import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { beginNarration } from '../../games/common/narrationActivity'
import { speakText } from '../audio/optionSpeech'
import LivelyMascot from './LivelyMascot'

vi.mock('../audio/optionSpeech', () => ({ speakText: vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  vi.mocked(speakText).mockClear()
})

const lineOf = (view: ReturnType<typeof render>) => view.container.firstElementChild?.getAttribute('data-mascot-line') ?? null

it('calls an idle child once, then cheers or encourages out loud', () => {
  vi.useFakeTimers()
  const view = render(<LivelyMascot voice className="" />)
  act(() => { vi.advanceTimersByTime(9_000) })
  expect(lineOf(view)).toBeNull()

  act(() => { window.dispatchEvent(new Event('pointerdown')); vi.advanceTimersByTime(9_000) })
  expect(lineOf(view)).toBeNull()
  act(() => { vi.advanceTimersByTime(1_000) })
  expect(lineOf(view)).toBe('call')
  act(() => { vi.advanceTimersByTime(600) })
  expect(speakText).toHaveBeenCalledTimes(1)

  view.rerender(<LivelyMascot voice answered encourage className="" />)
  expect(lineOf(view)).toBe('encourage')
  view.rerender(<LivelyMascot voice answered cheer className="" />)
  expect(lineOf(view)).toBe('cheer')
  act(() => { vi.advanceTimersByTime(600) })
  expect(speakText).toHaveBeenCalledTimes(2)
})

it('waits for the current narration to finish, and does not repeat a line after a pause', () => {
  vi.useFakeTimers()
  const finish = beginNarration()
  const view = render(<LivelyMascot voice answered cheer className="" />)
  act(() => { vi.advanceTimersByTime(600) })
  expect(speakText).not.toHaveBeenCalled()
  act(() => { finish() })
  expect(speakText).toHaveBeenCalledTimes(1)

  view.rerender(<LivelyMascot voice answered cheer quiet className="" />)
  view.rerender(<LivelyMascot voice answered cheer className="" />)
  act(() => { vi.advanceTimersByTime(600) })
  expect(speakText).toHaveBeenCalledTimes(1)
})

it('stays silent without voice and does not call while paused', () => {
  vi.useFakeTimers()
  const view = render(<LivelyMascot quiet className="" />)
  act(() => { vi.advanceTimersByTime(30_000) })
  expect(lineOf(view)).toBeNull()

  view.rerender(<LivelyMascot answered cheer className="" />)
  act(() => { vi.advanceTimersByTime(600) })
  expect(speakText).not.toHaveBeenCalled()
})
