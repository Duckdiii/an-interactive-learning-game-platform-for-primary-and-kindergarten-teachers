import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import JourneyTrack from './JourneyTrack'
import { ThemeContextObject } from './themeContextObject'
import { THEMES } from './themes'

it('walks one stop per finished question and arrives at the last one; every theme has a goal', () => {
  const { rerender, container } = render(
    <ThemeContextObject.Provider value={THEMES.get('farm')!}><JourneyTrack done={1} total={4} cheer={false} /></ThemeContextObject.Provider>,
  )
  expect(screen.getByRole('img', { name: 'Đã đi 1 trên 4 chặng tới đích' })).not.toHaveAttribute('data-arrived')
  expect(container.querySelectorAll('.journey-stop[data-done]')).toHaveLength(1)

  rerender(<ThemeContextObject.Provider value={THEMES.get('farm')!}><JourneyTrack done={4} total={4} cheer /></ThemeContextObject.Provider>)
  expect(screen.getByRole('img')).toHaveAttribute('data-arrived')

  expect([...THEMES.values()].every((theme) => theme.journeyGoal)).toBe(true)
})
