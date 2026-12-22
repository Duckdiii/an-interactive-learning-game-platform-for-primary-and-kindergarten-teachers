import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PROFILES } from '../profile/profiles'
import BeShell from './BeShell'
import StudentShell from './StudentShell'

vi.mock('../profile/useUiProfile', () => ({ useUiProfile: () => PROFILES.hocSinh }))

it.each([['BeShell', BeShell], ['StudentShell', StudentShell]])('%s moves the journey one stop only once the question is done', (_, Shell) => {
  const view = render(<Shell title="t" progress={{ current: 3, total: 5 }} />)
  expect(screen.getByRole('img', { name: 'Đã đi 2 trên 5 chặng tới đích' })).toBeInTheDocument()

  view.rerender(<Shell title="t" progress={{ current: 3, total: 5 }} answered />)
  expect(screen.getByRole('img', { name: 'Đã đi 3 trên 5 chặng tới đích' })).toBeInTheDocument()
  expect(view.container.querySelector('.journey-spark')).toBeNull()
})
