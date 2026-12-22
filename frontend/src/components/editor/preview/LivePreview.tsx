import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { viText } from '../../../constants/viText'
import { useIsDesktop } from '../../../hooks/useIsDesktop'
import { resolveUiProfile } from '../../../player/profile/resolveUiProfile'
import { getPlayableRenderer } from '../../../player/renderers'
import { playerRootVars } from '../../../player/theme/playerRootVars'
import type { GamePresentation, GameType, PresentationCarrier, PresentationMusic, PresentationWorld, QuestionDsl, Subject } from '../../../types/game-dsl.types'
import { musicUrlForTheme } from '../../../player/audio/backgroundMusic'
import { audioSource } from '../../../services/pipeline/audioSource'
import { editorPresentation } from './editorPresentation'
import GameTypeCover from '../../ui/GameTypeCover'
import Dialog from '../../ui/Dialog'
import Button from '../../Button'
import PhoneFrame from './PhoneFrame'
import PreviewScene from './PreviewScene'
import { DEFAULT_PREVIEW_DEVICE, PREVIEW_DEVICES, previewDeviceSize } from './previewModel'
import type { PreviewDevice } from './previewModel'

interface LivePreviewProps {
  gameType: GameType
  /** Câu đang chọn trong bản nháp; vắng là chưa có câu nào. */
  question: QuestionDsl | undefined
  title: string
  index: number
  total: number
  gradeLevel: string
  subject: Subject
  topic?: string
  /** Câu đang chọn còn lỗi kiểm tra: không dựng renderer vì dữ liệu dở có thể làm nó vỡ. */
  hasIssues: boolean
  /** Cách trình bày đã lưu (metadata.presentation); thiếu phần nào thì tự chọn giống màn chơi thử. */
  presentation?: GamePresentation
  /** Chuỗi riêng của game (gameId) để phần tự chọn cố định theo game. */
  seed?: string
  /** Giáo viên đổi thế giới hoặc vật mang đáp án: trình soạn ghi vào bản nháp nên lưu là còn. */
  onPresentationChange?: (change: GamePresentation) => void
  inDialog?: boolean
  thumbnail?: boolean
}

const text = viText.editor.preview

const DEVICE_LABEL: Record<PreviewDevice, string> = { tv: text.tv, tablet: text.tablet, phone: text.phone }

const PREVIEW_THEME_ITEMS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'farm', label: '🌾 Nông Trại' },
  { id: 'ocean', label: '🌊 Đại Dương' },
  { id: 'jungle', label: '🌴 Rừng Xanh' },
  { id: 'space', label: '🚀 Vũ Trụ' },
]

const PREVIEW_CARRIER_ITEMS: ReadonlyArray<{ id: PresentationCarrier; label: string }> = [
  { id: 'balloon', label: '🎈 Bóng bay' },
  { id: 'bubble', label: '🫧 Bong bóng' },
  { id: 'planet', label: '🪐 Hành tinh' },
  { id: 'fruit', label: '🍎 Quả' },
  { id: 'card', label: '🃏 Thẻ' },
  { id: 'fish', label: '🐟 Cá' },
  { id: 'flower', label: '🌼 Hoa' },
]

function ChipGroup<T extends string>({ title, label, items, active, onSelect }: {
  title: string
  label: string
  items: ReadonlyArray<{ id: T; label: string }>
  active: string
  onSelect: (id: T) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-bold text-ink-soft shrink-0">{title}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === active}
            onClick={() => onSelect(item.id)}
            className={[
              'rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer',
              item.id === active ? 'bg-brand text-white shadow-xs ring-1 ring-brand' : 'border border-ink/15 bg-white text-ink hover:border-brand/40',
            ].join(' ')}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}

type PresentationControlsProps = Pick<LivePreviewProps,
  'gameType' | 'subject' | 'topic' | 'presentation' | 'seed' | 'title' | 'onPresentationChange'>

const MUSIC_LABELS: Record<PresentationMusic, string> = {
  'music.happy': 'Vui tươi', 'music.cute': 'Dễ thương', 'music.calm': 'Êm dịu',
  'music.playful': 'Tinh nghịch', 'music.energetic': 'Sôi động', none: 'Không nhạc',
}

function MusicPicker({ themeId, music, onChange }: { themeId: string; music?: PresentationMusic; onChange: (music?: PresentationMusic) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
        Nhạc nền
        <select value={music ?? ''} onChange={(event) => onChange((event.target.value || undefined) as PresentationMusic | undefined)}
          className="min-h-9 rounded-lg border border-ink/15 bg-white px-2 text-xs font-bold text-ink">
          <option value="">Tự chọn theo nền</option>
          {Object.entries(MUSIC_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {music === 'none' ? null : <audio aria-label="Nghe thử nhạc nền" controls preload="none" src={audioSource(musicUrlForTheme(themeId, music))} className="h-9 max-w-full" />}
    </div>
  )
}

export function PresentationControls({ gameType, subject, topic, presentation, seed, title, onPresentationChange }: PresentationControlsProps) {
  const { theme, presentation: resolved } = editorPresentation({ presentation, subject, gameType, topic, seed: seed ?? title })
  return (
    <div className="space-y-2">
      <ChipGroup title="Thế giới" label="Chuyển đổi thế giới game" items={PREVIEW_THEME_ITEMS} active={theme.id}
        onSelect={(world) => onPresentationChange?.({ world: world as PresentationWorld })} />
      {gameType === 'QUIZ' ? (
        <ChipGroup title="Vật mang đáp án" label="Chọn vật mang đáp án" items={PREVIEW_CARRIER_ITEMS} active={resolved.carrier}
          onSelect={(carrier) => onPresentationChange?.({ carrier })} />
      ) : null}
      <MusicPicker themeId={theme.id} music={presentation?.music} onChange={(music) => onPresentationChange?.({ music })} />
    </div>
  )
}

export function PreviewLauncher({ showThumbnail, ...props }: Omit<LivePreviewProps, 'inDialog' | 'thumbnail'> & { showThumbnail: boolean }) {
  const [open, setOpen] = useState(false)
  const desktop = useIsDesktop()
  const title = props.question ? `Xem thử · Câu ${props.index + 1}` : 'Xem thử'
  const close = () => setOpen(false)
  const canRender = props.question && !props.hasIssues && getPlayableRenderer(props.gameType)

  return (
    <section aria-labelledby="preview-launcher-title" className="space-y-3 rounded-card bg-surface p-4 shadow-card">
      <h2 id="preview-launcher-title" className="font-display text-lg font-extrabold">
        {viText.editor.seeTab}{props.question ? ` · Câu ${props.index + 1}` : ''}
      </h2>
      {props.question ? (
        <div className="relative aspect-video overflow-hidden rounded-xl bg-brand-soft">
          <div inert aria-hidden="true" className="pointer-events-none absolute inset-0">
            {canRender && showThumbnail && !open ? <LivePreview {...props} thumbnail /> : props.question.imageUrl ? (
              <img src={props.question.imageUrl} alt="" className="size-full object-cover" />
            ) : <GameTypeCover gameType={props.gameType} subject={props.subject} compact />}
          </div>
          <button type="button" aria-haspopup="dialog" aria-label={`Preview: Câu ${props.index + 1}`}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true })
              setOpen(true)
            }}
            className="group absolute inset-0 size-full rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          >
            <span className="absolute inset-0 grid place-items-center bg-black/35 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none">
              <span className="rounded-xl bg-brand px-3 py-2 text-sm font-bold text-white">Preview</span>
            </span>
          </button>
        </div>
      ) : <p className="text-sm text-ink-soft">{viText.editor.emptyQuestions}</p>}
      {open ? (
        <Dialog title={title} wide fullScreen={!desktop} preserveScroll onEscape={close}>
          <Button type="button" variant="secondary" className="my-2 self-end" onClick={close}>Đóng</Button>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <LivePreview {...props} inDialog />
          </div>
        </Dialog>
      ) : null}
    </section>
  )
}

// Đo chiều rộng khung chứa để co thiết bị (kích thước thiết kế) vừa cột. Chưa đo được (jsdom, chưa vẽ) thì giữ tỉ lệ 1.
function useScale(designWidth: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  // useLayoutEffect: đo trước lần vẽ đầu để khung không chớp ở kích thước thật rồi mới co lại.
  useLayoutEffect(() => {
    const node = ref.current

    if (!node) return

    const update = () => setWidth(node.clientWidth)

    update()
    const observer = new ResizeObserver(update)

    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  return { ref, scale: width > 0 ? Math.min(1, width / designWidth) : 1 }
}

interface DeviceFrameProps {
  width: number
  height: number
  vars: Record<string, string>
  children: React.ReactNode
}

function DeviceFrame({ width, height, vars, children }: DeviceFrameProps) {
  const { ref, scale } = useScale(width)
  // Biến --play-* gắn lên chính khung này (không lên documentElement như usePlayerRootStyle) nên không đổi màu trang giáo viên.
  // Konva tự chia toạ độ chạm theo tỉ lệ getBoundingClientRect/offsetWidth nên vẫn đúng dưới CSS scale (đã thử trên trình duyệt).
  const style = { ...vars, width, height, transform: `scale(${scale})`, transformOrigin: 'top left' } as CSSProperties

  return (
    <div className="overflow-hidden rounded-2xl border-4 border-ink bg-ink">
      <div ref={ref} className="relative w-full overflow-hidden" style={{ height: height * scale }}>
        <div
          role="group"
          aria-roledescription={text.frameRole}
          aria-label={text.frameLabel}
          data-testid="preview-frame"
          data-game-hotkeys-off=""
          className="absolute left-0 top-0"
          style={style}
        >
          {children}
        </div>
      </div>
    </div>
  )
}

// Cột "Bé sẽ thấy": chạy CHÍNH khung (shell) và renderer của phần chơi, thu nhỏ theo thiết bị giáo viên chọn. Chấm cục bộ, không gọi API.
export default function LivePreview({
  gameType,
  question,
  title,
  index,
  total,
  gradeLevel,
  subject,
  topic,
  hasIssues,
  presentation,
  seed,
  onPresentationChange,
  inDialog = false,
  thumbnail = false,
}: LivePreviewProps) {
  const desktop = useIsDesktop()
  // Hộp xem thử trên máy tính mở sẵn ở Laptop (giống màn chơi thử); khung Điện thoại màn ngang bố cục gọn, dễ tưởng là bị dẹp.
  const [device, setDevice] = useState<PreviewDevice>(inDialog && !desktop ? 'phone' : DEFAULT_PREVIEW_DEVICE)
  const profile = resolveUiProfile({ gradeLevel })
  const Renderer = getPlayableRenderer(gameType)
  const size = thumbnail ? previewDeviceSize(gameType, 'tv') : inDialog && device === 'tablet' ? { width: 1366, height: 768 } : previewDeviceSize(gameType, device)

  const body = () => {
    if (!question) return <p className="text-base text-ink-soft">{viText.editor.emptyQuestions}</p>

    if (!Renderer) {
      return (
        <>
          <div className="max-w-sm overflow-hidden rounded-xl">
            <GameTypeCover gameType={gameType} subject={subject} />
          </div>
          <p className="rounded-xl bg-sun-soft px-4 py-3 text-base">{text.comingSoon}</p>
        </>
      )
    }

    if (hasIssues) return <p className="rounded-xl bg-sun-soft px-4 py-3 text-base">{text.fixFirst}</p>

    const scene = {
      gameType, title, index, total, gradeLevel, subject, topic, presentation, seed,
      question: thumbnail ? { ...question, audioText: '', audioUrl: undefined } : question,
    }

    return (
      <DeviceFrame width={size.width} height={size.height} vars={playerRootVars(profile).vars}>
        {inDialog && device === 'phone' ? <PhoneFrame scene={scene} /> : <PreviewScene {...scene} />}
      </DeviceFrame>
    )
  }

  // Ảnh nhỏ chỉ cần màn chơi; tiêu đề, bộ chọn Thế giới và nút thiết bị thuộc khung đầy đủ.
  if (thumbnail) return body()

  return (
    <div className={inDialog ? 'space-y-4 py-2' : 'space-y-4 rounded-card bg-surface p-5 shadow-card'}>
      {!inDialog ? <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-extrabold">
          {viText.editor.seeTab}{question ? ` · ${viText.editor.questionLabel} ${index + 1}` : ''}
        </h2>
        {question && Renderer ? (
          <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-bold text-brand-strong">
            {profile.band === 'be' ? text.bandBe : text.bandHocSinh}
          </span>
        ) : null}
      </div> : null}

      {/* Đổi nhanh thế giới và vật mang đáp án; trình soạn lưu vào bản nháp nên màn chơi thử đổi theo và lưu là còn. */}
      {!inDialog ? <PresentationControls {...{ gameType, subject, topic, presentation, seed, title, onPresentationChange }} /> : null}

      {question && Renderer ? (
        <div role="group" aria-label={text.devicesLabel} className="flex flex-wrap gap-2">
          {PREVIEW_DEVICES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === device}
              onClick={() => setDevice(item)}
              className={[
                'min-h-11 rounded-xl border-2 px-3 text-base font-bold',
                item === device ? 'border-brand bg-brand-soft text-brand-strong' : 'border-ink/20 bg-surface text-ink',
              ].join(' ')}
            >
              {inDialog && item === 'tablet' ? 'Laptop' : inDialog && item === 'tv' ? 'TV' : DEVICE_LABEL[item]}
            </button>
          ))}
        </div>
      ) : null}
      {inDialog ? <div className={device === 'phone' ? (size.height > size.width ? 'mx-auto max-w-72' : 'mx-auto max-w-3xl') : 'mx-auto max-w-4xl'}>{body()}</div> : body()}
    </div>
  )
}
