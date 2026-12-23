import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import StreakCelebration from './StreakCelebration'
import TouchFx from './TouchFx'

afterEach(() => vi.useRealTimers())

it('bounces the touched card, pops bubbles and cleans them up; a disabled card stays still', () => {
  vi.useFakeTimers()
  render(<div><TouchFx /><button>Thẻ</button><button disabled>Khóa</button></div>)

  fireEvent.pointerDown(screen.getByRole('button', { name: 'Khóa' }))
  expect(document.querySelector('.touch-burst')).toBeNull()

  fireEvent.pointerDown(screen.getByRole('button', { name: 'Thẻ' }))
  expect(screen.getByRole('button', { name: 'Thẻ' })).toHaveClass('touch-bounce')
  expect(document.querySelectorAll('.touch-burst i')).toHaveLength(6)
  vi.advanceTimersByTime(500)
  expect(document.querySelector('.touch-burst')).toBeNull()
})

it('stops popping on a canvas once answered, and stays still with reduced motion', () => {
  const view = render(<div><TouchFx answered /><canvas /></div>)
  fireEvent.pointerDown(view.container.querySelector('canvas')!)
  expect(document.querySelector('.touch-burst')).toBeNull()
  view.unmount()

  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  render(<div><TouchFx /><button>Thẻ</button></div>)
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Thẻ' }))
  expect(document.querySelector('.touch-burst')).toBeNull()
  vi.unstubAllGlobals()
})

it('shows the streak only from two correct answers in a row', () => {
  const view = render(<StreakCelebration active streak={1} />)
  expect(screen.queryByTestId('streak-pop')).toBeNull()
  view.rerender(<StreakCelebration active streak={3} />)
  expect(screen.getByTestId('streak-pop')).toHaveTextContent('3')
})
