/**
 * Chuyển tiêu điểm sang một phần tử ở tick kế tiếp sau khi React cập nhật DOM
 * (ví dụ sau khi bước cũ hoặc nút kích hoạt vừa bị gỡ khỏi cây).
 * Gom chung tại đây thay vì rải `setTimeout(..., 0)` khắp các component.
 */
export function deferFocus(
  target: string | (() => HTMLElement | null | undefined),
  options?: FocusOptions,
): void {
  setTimeout(() => {
    const element = typeof target === 'string' ? document.getElementById(target) : target()
    element?.focus(options)
  }, 0)
}

export function deferScrollTopAndFocus(
  target: () => HTMLElement | null | undefined,
): void {
  setTimeout(() => {
    window.scrollTo({ top: 0 })
    target()?.focus({ preventScroll: true })
  }, 0)
}
