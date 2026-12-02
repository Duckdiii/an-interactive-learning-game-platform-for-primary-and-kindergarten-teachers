import { viText } from '../../constants/viText'

/** Nút bật/tắt nhạc nền, đặt trong thanh đầu của khung chơi (không đè lên vùng chơi). Chỉ bật khi được bấm, cũng là lúc trình duyệt cho phép phát tiếng. */
export default function MusicToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className="min-h-[var(--play-min-touch)] rounded-xl border-2 border-play-outline px-4 text-base"
    >
      <span aria-hidden="true">{on ? '🎵' : '🔇'} </span>
      {viText.player.music}
    </button>
  )
}
