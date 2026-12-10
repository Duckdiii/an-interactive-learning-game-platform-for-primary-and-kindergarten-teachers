import confetti from 'canvas-confetti'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { resolveShareUrl } from '../../config/studentApp'
import { presentPath, roomHostPath } from '../../routes/paths'
import { viText } from '../../constants/viText'
import { usePublishSettings } from '../../hooks/usePublishSettings'
import { resolveAgeBand } from '../../player/profile/resolveUiProfile'
import type { AgeBand } from '../../player/profile/types'
import { getPlayableRenderer } from '../../player/renderers'
import type { GameType } from '../../types/game-dsl.types'
import type { PublishResult } from '../../types/publish.types'
import { safeHttpUrl } from '../../utils/safeUrl'
import Button from '../Button'
import { buttonClass } from '../buttonStyles'
import Dialog from '../ui/Dialog'
import QrCode from '../ui/QrCode'
import CopyField from './CopyField'
import ParentMessage from './ParentMessage'
import PublishSettingsRow from './PublishSettingsRow'

interface PublishDialogProps {
  result: PublishResult
  // Tên trò chơi để điền sẵn vào phiếu mời và tin nhắn mẫu gửi phụ huynh.
  gameTitle: string
  // Phòng chỉ mở được với loại game đã có renderer.
  gameType: GameType
  // Khối lớp của game, để gợi ý cách chơi hợp với lớp.
  gradeLevel: string
  // Giáo viên đã sửa thêm trong lúc chờ xuất bản (phần đó chưa lưu).
  hasUnsavedAfter: boolean
  onClose: () => void
}

type PlayId = 'present' | 'room'

const text = viText.editor.publish
// Khung Bé (Mầm non, lớp 1) hợp trình chiếu cả lớp; khung Học sinh hợp thi đấu mỗi bạn một máy.
const RECOMMENDED: Record<AgeBand, PlayId> = { be: 'present', hocSinh: 'room' }

// Một cách chơi cả lớp: cách được gợi ý theo khối lớp có viền nổi và nút chính, cách còn lại là nút phụ.
function PlayOption({ id, recommended, children }: { id: PlayId; recommended: boolean; children: ReactNode }) {
  const card = text.cards[id]

  return (
    <section aria-labelledby={`publish-card-${id}`} className={`flex flex-col gap-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line ${recommended ? 'outline-4 outline-brand' : ''}`}>
      <h2 id={`publish-card-${id}`} className="font-display text-xl font-extrabold text-ink">
        {card.title}
      </h2>
      {recommended ? <p className="text-sm font-extrabold text-brand-strong">{text.recommended}</p> : null}
      <p className="text-sm font-semibold leading-relaxed text-ink">{card.body}</p>
      {children}
    </section>
  )
}

// Hộp thoại sau khi xuất bản (F7): một "phiếu mời" có cuống xé (mã to + QR), hai cách chơi cả lớp, in phiếu, tin nhắn phụ huynh và cài đặt khi chơi.
// Liên kết và mã QR CHỈ hiện khi địa chỉ là http/https (kể cả khi Backend trả về).
export default function PublishDialog({ result, gameTitle, gameType, gradeLevel, hasUnsavedAfter, onClose }: PublishDialogProps) {
  const celebrationCanvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = celebrationCanvas.current
    if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    let burst: ReturnType<typeof confetti.create> | undefined
    const frame = window.requestAnimationFrame(() => {
      if (!canvas.getContext('2d')) return
      burst = confetti.create(canvas, { resize: true, disableForReducedMotion: true })
      void burst({
        particleCount: 28,
        spread: 66,
        startVelocity: 20,
        scalar: 0.75,
        ticks: 54,
        origin: { x: 0.5, y: 0.4 },
        colors: ['#F5B83D', '#5BAA6A', '#3A8BDD', '#E4604E'],
      })
    })
    return () => {
      window.cancelAnimationFrame(frame)
      burst?.reset()
    }
  }, [])

  const url = safeHttpUrl(resolveShareUrl(result.shareCode, result.shareUrl))
  const settings = usePublishSettings(result.gameId)
  const recommended = RECOMMENDED[resolveAgeBand({ gradeLevel, uiOverride: settings.settings?.uiOverride })]
  const { present, room, home, ticket } = text.cards
  const roomReady = getPlayableRenderer(gameType) !== undefined

  const presentOption = (
    <PlayOption key="present" id="present" recommended={recommended === 'present'}>
      <Link
        to={presentPath(result.gameId)}
        target="_blank"
        rel="noopener noreferrer"
        aria-describedby="present-note"
        className={`${buttonClass(recommended === 'present' ? 'primary' : 'secondary')} mt-auto`}
      >
        {present.action}
        <span className="sr-only"> {present.opensNew}</span>
      </Link>
      <p id="present-note" className="text-sm text-ink-soft">
        {present.note}
      </p>
    </PlayOption>
  )
  const roomOption = (
    <PlayOption key="room" id="room" recommended={recommended === 'room'}>
      {roomReady ? (
        <Link
          to={roomHostPath(result.gameId)}
          target="_blank"
          rel="noopener noreferrer"
          aria-describedby="room-reason"
          className={`${buttonClass(recommended === 'room' ? 'primary' : 'secondary')} mt-auto`}
        >
          {room.action}
          <span className="sr-only"> {present.opensNew}</span>
        </Link>
      ) : (
        // aria-disabled (không dùng disabled) để nút còn nhận tiêu điểm và đọc được lý do.
        <Button type="button" variant="secondary" aria-disabled="true" aria-describedby="room-reason" onClick={(event) => event.preventDefault()} className="mt-auto cursor-not-allowed opacity-70">
          {room.action}
          <span className="ml-2 rounded-full bg-sun-soft px-2 py-0.5 text-sm text-ink ring-1 ring-sun">{text.soon}</span>
        </Button>
      )}
      <p id="room-reason" className="text-sm text-ink-soft">
        {roomReady ? 'Chọn lớp, rồi chia sẻ mã PIN để học sinh vào phòng.' : room.unsupported}
      </p>
    </PlayOption>
  )

  return (
    <Dialog title={text.panelTitle} initialFocusId="share-code" describedById="share-intro" onEscape={onClose} wide hideTitle>
      <canvas ref={celebrationCanvas} data-publish-celebration="" aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 h-full w-full motion-reduce:hidden print:hidden" />
      <div className="relative space-y-5">
        <button type="button" aria-label={text.close} onClick={onClose} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl bg-paper text-xl font-bold text-ink hover:bg-brand-soft">
          <span aria-hidden="true">×</span>
        </button>
        <div className="flex items-center gap-4 pr-12">
          <div aria-hidden="true" className="relative h-20 w-28 shrink-0">
            <span className="absolute left-0 top-4 flex h-14 w-14 -rotate-12 items-center justify-center rounded-2xl border-4 border-math-mark bg-math-soft font-display text-3xl font-extrabold text-math-ink">1</span>
            <span className="absolute left-14 top-0 flex h-14 w-14 rotate-[10deg] items-center justify-center rounded-2xl border-4 border-sun bg-sun-soft font-display text-3xl font-extrabold text-sun-ink">✓</span>
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold leading-tight text-ink sm:text-3xl">{text.ready.replace('{title}', gameTitle)}</h1>
            <p id="share-intro" className="mt-1 text-base font-bold text-ink-soft">
              {text.howToPlay}
            </p>
          </div>
        </div>

        {/* Phiếu mời: phần chính (tên, mã to) và cuống có QR, ngăn cách bằng đường đứt nét. */}
        <section aria-label={ticket.label} className="mx-auto flex w-full max-w-3xl flex-col sm:flex-row">
          <div className="min-w-0 flex-1 rounded-t-3xl border-4 border-b-0 border-sun-base bg-sun-soft p-6 sm:rounded-l-3xl sm:rounded-tr-none sm:border-b-4 sm:border-r-0 sm:p-8">
            <p className="text-sm font-black tracking-widest text-sun-base">{ticket.eyebrow}</p>
            <p className="mt-1 break-words font-display text-2xl font-extrabold text-sun-ink">{gameTitle}</p>
            <p aria-hidden="true" className="mt-2 font-display text-5xl font-extrabold tracking-[0.12em] text-sun-ink sm:text-6xl">
              {result.shareCode}
            </p>
            <p className="mt-3 text-base font-semibold text-sun-ink">{ticket.hint}</p>
          </div>
          <div aria-hidden="true" className="border-t-4 border-dashed border-sun-base sm:border-l-4 sm:border-t-0" />
          <div className="flex flex-col items-center justify-center gap-2 rounded-b-3xl border-4 border-t-0 border-sun-base bg-sun-soft p-4 sm:w-60 sm:rounded-r-3xl sm:rounded-bl-none sm:border-l-0 sm:border-t-4">
            <div className="w-full">
              <QrCode value={url} label={viText.qr.shareLabel} fileName={`qr-${result.shareCode}`} />
            </div>
            <p className="text-sm font-bold text-sun-ink">{ticket.stub}</p>
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">{recommended === 'room' ? [roomOption, presentOption] : [presentOption, roomOption]}</div>

        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <CopyField id="share-code" label={text.codeLabel} value={result.shareCode} />
            {url ? <CopyField id="share-link" label={text.linkLabel} value={url} /> : null}
          </div>
          <Button type="button" variant="accent" onClick={() => window.print()}>
            {home.print}
          </Button>
          <ParentMessage key={`${result.shareCode}|${url}|${gameTitle}`} title={gameTitle} shareCode={result.shareCode} shareUrl={url} />
        </div>

        <PublishSettingsRow state={settings} />

        <p className="text-sm text-ink-soft">{text.studentPagePending}</p>
        {hasUnsavedAfter ? (
          <p role="note" className="rounded-xl bg-sun-soft px-4 py-3 text-base text-ink ring-1 ring-sun">
            {text.unsavedAfter}
          </p>
        ) : null}
      </div>

      {/* Chỉ hiện khi in (CSS @media print trong index.css chỉ in vùng này). Thuộc tính hidden để trình đọc màn hình bỏ qua. */}
      <div data-print-sheet hidden className="print:block">
        <h1 className="text-3xl font-extrabold">{home.printHeading}</h1>
        <p className="mt-2 text-xl font-bold">{gameTitle}</p>
        <p className="mt-2 text-lg">{home.printSteps}</p>
        {url ? <QRCodeSVG value={url} size={256} level="M" marginSize={4} bgColor="#ffffff" fgColor="#000000" className="my-4" /> : null}
        <p className="font-mono text-5xl font-extrabold tracking-widest">{result.shareCode}</p>
        {url ? <p className="mt-2 break-all text-base">{url}</p> : null}
        {/* Cuống xé: cắt theo đường đứt nét để mỗi bé mang một cuống về nhà. */}
        <div data-print-stub className="mt-8 flex items-center gap-4 border-t-4 border-dashed border-black pt-4">
          {url ? <QRCodeSVG value={url} size={112} level="M" marginSize={4} bgColor="#ffffff" fgColor="#000000" /> : null}
          <div>
            <p className="text-base font-bold">{gameTitle}</p>
            <p className="font-mono text-3xl font-extrabold tracking-widest">{result.shareCode}</p>
            <p className="text-sm">{home.printStub}</p>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
