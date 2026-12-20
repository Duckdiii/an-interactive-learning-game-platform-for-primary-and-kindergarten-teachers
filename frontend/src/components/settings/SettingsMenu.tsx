import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDisplayPreferences } from '../../context/displayPreferencesObject'
import { ROUTES } from '../../routes/paths'
import type { FontSizeScale, SurfaceTone } from '../../utils/preferencesStorage'
import { useOnboarding } from '../onboarding/onboardingContext'
import Icon from '../ui/Icon'

const FONT_OPTIONS: readonly { value: FontSizeScale; label: string; sample: string }[] = [
  { value: 'sm', label: 'Nhỏ', sample: 'A' },
  { value: 'md', label: 'Vừa', sample: 'A' },
  { value: 'lg', label: 'Lớn', sample: 'A' },
  { value: 'xl', label: 'Rất lớn', sample: 'A' },
]

const FONT_SAMPLE_CLASS: Record<FontSizeScale, string> = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
  xl: 'text-lg',
}

const SURFACE_OPTIONS: readonly {
  value: SurfaceTone
  label: string
  hint: string
  bg: string
  card: string
  border: string
}[] = [
  { value: 'cream', label: 'Kem ấm', hint: 'Mặc định', bg: '#fbf6ec', card: '#ffffff', border: '#e7dcc5' },
  { value: 'bright', label: 'Sáng rõ', hint: 'Ban ngày', bg: '#f5f7fa', card: '#ffffff', border: '#cfd8e3' },
  { value: 'dusk', label: 'Dịu tối', hint: 'Buổi tối', bg: '#1e242b', card: '#28313b', border: '#3e4c5c' },
]

function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-sm font-extrabold text-ink">
          {label}
        </label>
        <p className="text-xs font-semibold text-ink-soft">{hint}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={[
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-strong motion-reduce:transition-none',
          checked
            ? 'border-brand bg-brand'
            : 'border-line bg-paper',
        ].join(' ')}
      >
        <span
          aria-hidden="true"
          className={[
            'inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none',
            checked ? 'translate-x-5' : 'translate-x-0.5',
          ].join(' ')}
        />
      </button>
    </div>
  )
}

export default function SettingsMenu({
  compact = false,
  className = '',
}: {
  /** Dùng nút chỉ có biểu tượng gọn trên thanh đầu di động. */
  compact?: boolean
  className?: string
}) {
  const { preferences, hasCustomPreferences, updatePreference, resetPreferences } = useDisplayPreferences()
  const onboarding = useOnboarding()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const headingId = useId()

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  const openVoiceSettings = () => {
    setOpen(false)
    navigate(`${ROUTES.teacherProfile}?tab=teaching#teacher-profile-voice`)
  }

  const restartGuide = async () => {
    setOpen(false)
    if (!onboarding) {
      navigate(ROUTES.dashboard)
      return
    }
    const step = onboarding.progress?.step
    const next = await onboarding.change(step === 'COMPLETE' ? 'RESTART' : 'START')
    if (!next) return
    if (next.step !== 'CREATE' && next.gameId) {
      navigate(`${ROUTES.workspaceEditor}?gameId=${encodeURIComponent(next.gameId)}&guide=1`)
    } else {
      navigate(`${ROUTES.createGame}?guide=1`)
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={compact ? 'Cài đặt' : undefined}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
        className={
          compact
            ? 'relative grid h-11 w-11 place-items-center rounded-xl border-2 border-ink/15 text-ink-soft transition hover:border-brand hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong motion-reduce:transition-none'
            : [
                'relative inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface/95 px-3.5 py-1.5 text-xs font-extrabold text-ink shadow-xs backdrop-blur-xs transition hover:border-brand/60 hover:bg-brand-soft/60 hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong motion-reduce:transition-none',
                open ? 'border-brand bg-brand-soft text-brand-strong' : '',
              ].join(' ')
        }
      >
        <Icon name="settings" className={compact ? 'h-5 w-5' : 'h-4 w-4'} />
        {compact ? null : <span>Cài đặt</span>}
        {hasCustomPreferences ? (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand ring-2 ring-surface"
          />
        ) : null}
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={headingId}
          className="results-fade-up absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(21.5rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-line bg-surface text-ink shadow-[0_20px_50px_rgba(27,35,51,0.18)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-line/70 bg-paper/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                <Icon name="settings" className="h-4 w-4" />
              </span>
              <div>
                <h2 id={headingId} className="font-display text-base font-extrabold leading-tight text-ink">
                  Cài đặt hiển thị
                </h2>
                <p className="text-[11px] font-semibold text-ink-soft">Áp dụng chung cho mọi trang</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng cài đặt"
              onClick={() => {
                setOpen(false)
                triggerRef.current?.focus()
              }}
              className="grid h-8 w-8 place-items-center rounded-full text-ink-soft transition hover:bg-brand-soft hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-[min(78vh,38rem)] space-y-3 overflow-y-auto px-4 py-3 [scrollbar-width:thin]">
            {/* 1. Cỡ chữ giao diện */}
            <fieldset className="space-y-2">
              <legend className="text-[11px] font-extrabold uppercase tracking-wider text-ink-soft">
                Cỡ chữ giao diện
              </legend>
              <div className="grid grid-cols-4 gap-1.5">
                {FONT_OPTIONS.map((option) => {
                  const active = preferences.fontSize === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updatePreference('fontSize', option.value)}
                      className={[
                        'flex flex-col items-center justify-center rounded-2xl border px-2 py-2 transition focus-visible:outline-2 focus-visible:outline-brand-strong motion-reduce:transition-none',
                        active
                          ? 'border-brand bg-brand-soft font-extrabold text-brand-strong shadow-xs'
                          : 'border-line/80 bg-paper/50 font-bold text-ink hover:border-brand/40',
                      ].join(' ')}
                    >
                      <span aria-hidden="true" className={`font-display leading-none ${FONT_SAMPLE_CLASS[option.value]}`}>
                        {option.sample}
                      </span>
                      <span className="mt-1 text-[11px] leading-tight">{option.label}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            {/* 2. Tông nền dịu mắt */}
            <fieldset className="space-y-2">
              <legend className="text-[11px] font-extrabold uppercase tracking-wider text-ink-soft">
                Tông nền dịu mắt
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {SURFACE_OPTIONS.map((tone) => {
                  const active = preferences.surfaceTone === tone.value
                  return (
                    <button
                      key={tone.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updatePreference('surfaceTone', tone.value)}
                      className={[
                        'flex flex-col items-start rounded-2xl border p-2 text-left transition focus-visible:outline-2 focus-visible:outline-brand-strong motion-reduce:transition-none',
                        active
                          ? 'border-brand bg-brand-soft/75 ring-1 ring-brand/40'
                          : 'border-line/80 bg-paper/45 hover:border-brand/40',
                      ].join(' ')}
                    >
                      <span
                        aria-hidden="true"
                        className="mb-1.5 flex h-6 w-full items-center gap-1 rounded-lg border px-1.5"
                        style={{ backgroundColor: tone.bg, borderColor: tone.border }}
                      >
                        <span className="h-3 w-4 rounded-xs border" style={{ backgroundColor: tone.card, borderColor: tone.border }} />
                        <span className="h-1.5 flex-1 rounded-full bg-brand/70" />
                      </span>
                      <span className="text-xs font-extrabold text-ink">{tone.label}</span>
                      <span className="text-[10px] font-semibold text-ink-soft">{tone.hint}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            {/* 3. Công tắc Hiển thị, Chuyển động & Âm thanh */}
            <div className="divide-y divide-line/60 rounded-2xl border border-line/70 bg-paper/45 px-3 py-0.5">
              <SwitchRow
                id={`${panelId}-contrast`}
                label="Chế độ máy chiếu"
                hint="Tăng độ đậm viền và chữ để nhìn rõ khi chiếu lớp"
                checked={preferences.highContrast}
                onChange={(next) => updatePreference('highContrast', next)}
              />
              <SwitchRow
                id={`${panelId}-ambient`}
                label="Chuyển động nền"
                hint="Tắt nếu muốn dừng mây, lá cây, máy bay giấy..."
                checked={!preferences.ambientPaused}
                onChange={(enabled) => updatePreference('ambientPaused', !enabled)}
              />
              <SwitchRow
                id={`${panelId}-pointer`}
                label="Cây chỉ bảng theo chuột"
                hint="Que chỉ bảng lia theo chuột ở Trang chủ"
                checked={preferences.pointerStickEnabled}
                onChange={(next) => updatePreference('pointerStickEnabled', next)}
              />
              <SwitchRow
                id={`${panelId}-mute`}
                label="Tắt tiếng xem trước nhanh"
                hint="Im lặng tiếng đọc đề và hiệu ứng khi soạn bài"
                checked={preferences.mutePreviewAudio}
                onChange={(next) => updatePreference('mutePreviewAudio', next)}
              />
            </div>

            {/* 4. Lối tắt tiện ích nhanh */}
            <div className="space-y-1.5 border-t border-line/70 pt-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-soft">Tiện ích nhanh</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={openVoiceSettings}
                  className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-line bg-paper/60 px-2.5 py-1.5 text-xs font-extrabold text-ink transition hover:border-brand/50 hover:bg-brand-soft/60 hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong"
                >
                  <span>Giọng đọc mặc định</span>
                  <span aria-hidden="true">→</span>
                </button>
                <button
                  type="button"
                  disabled={onboarding?.pending}
                  onClick={() => void restartGuide()}
                  className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-line bg-paper/60 px-2.5 py-1.5 text-xs font-extrabold text-ink transition hover:border-brand/50 hover:bg-brand-soft/60 hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong disabled:opacity-50"
                >
                  <span>Xem lại hướng dẫn</span>
                </button>
              </div>
            </div>
          </div>

          {/* Footer: Khôi phục mặc định */}
          <div className="flex items-center justify-between border-t border-line/70 bg-paper/60 px-4 py-2.5">
            <span className="text-[11px] font-semibold text-ink-soft">
              {hasCustomPreferences ? 'Đã tùy chỉnh hiển thị' : 'Đang dùng mặc định'}
            </span>
            <button
              type="button"
              disabled={!hasCustomPreferences}
              onClick={resetPreferences}
              className="rounded-lg px-2.5 py-1 text-xs font-extrabold text-brand-strong transition hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand-strong disabled:cursor-not-allowed disabled:opacity-45"
            >
              Khôi phục mặc định
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
