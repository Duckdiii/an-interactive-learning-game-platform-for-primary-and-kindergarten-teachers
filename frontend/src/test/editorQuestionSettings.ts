import { fireEvent, screen, within } from '@testing-library/react'

export function openQuestionSettings(...sections: Array<'audio' | 'image'>) {
  const tab = screen.getByRole('tab', { name: 'Thiết lập câu' })
  if (tab.getAttribute('aria-selected') !== 'true') fireEvent.click(tab)
  const panel = within(screen.getByRole('tabpanel', { name: 'Thiết lập câu' }))

  for (const section of sections) {
    const summary = panel.getByText(section === 'audio' ? 'Lời đọc giọng nói AI' : 'Hình ảnh minh họa câu hỏi').closest('summary')
    if (summary && !summary.closest('details')?.open) fireEvent.click(summary)
  }
}

export function openQuestionContent() {
  const tab = screen.getByRole('tab', { name: 'Sửa câu', selected: false, hidden: false })
  fireEvent.click(tab)
}
