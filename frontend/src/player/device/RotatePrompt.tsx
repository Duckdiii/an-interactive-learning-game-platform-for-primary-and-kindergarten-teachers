import { viText } from '../../constants/viText'
import { useUiProfile } from '../profile/useUiProfile'
import Mascot from '../theme/Mascot'

/** Điện thoại dọc có ít chỗ cho những trò chơi dùng bố cục rộng. */
export const PORTRAIT_PHONE_QUERY = '(orientation: portrait) and (max-width: 767px)'

export default function RotatePrompt({ onStayPortrait }: { onStayPortrait: () => void }) {
  const { tokens } = useUiProfile()
  const text = viText.player.device

  return (
    <main role="dialog" aria-modal="true" aria-labelledby="player-rotate-title" className="fixed inset-0 z-30 grid place-items-center overflow-auto bg-play-page play-safe-x play-safe-y [--play-pad-y:0px] text-center text-play-ink">
      <section className="flex max-w-md flex-col items-center gap-4">
        {tokens.decoration ? <Mascot state="speak" /> : null}
        <h1 id="player-rotate-title" className="text-3xl font-bold">{text.rotateTitle}</h1>
        <p className="text-lg text-play-ink-soft">{text.rotateHint}</p>
        <button type="button" onClick={onStayPortrait} className="mt-4 min-h-[var(--play-min-touch)] rounded-xl border-2 border-play-outline bg-white px-5 text-base font-bold text-play-ink">
          {text.stayPortrait}
        </button>
      </section>
    </main>
  )
}
