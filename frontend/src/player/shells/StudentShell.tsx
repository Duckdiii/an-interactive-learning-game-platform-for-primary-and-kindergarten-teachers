import { viText } from '../../constants/viText'
import { useUiProfile } from '../profile/useUiProfile'
import { useTheme } from '../theme/useTheme'
import JourneyTrack from '../theme/JourneyTrack'
import LivelyMascot from '../theme/LivelyMascot'
import TouchFx from '../theme/TouchFx'
import PlayScenery from '../theme/PlayScenery'
import ShellFooter from './ShellFooter'
import type { ShellProps } from './types'

/** Khung Học sinh (lớp 2 đến 5): tên game và "Câu x/y", đồng hồ và điểm ở thanh trên, thanh phản hồi dính đáy. */
export default function StudentShell({ title, progress, answered = false, cheer = false, encourage, quiet, voice, score, remainingSeconds, mascot, feedback, showHotkeyHint, onPause, extraControls, embedded, scene, children }: ShellProps) {
  const { band } = useUiProfile()
  const theme = useTheme()
  const showTimer = typeof remainingSeconds === 'number'

  return (
    <div data-band={band} data-play-world={theme.id} data-scene={scene} className={`relative isolate flex flex-col bg-play-page text-play-ink ${embedded ? 'h-full min-h-0 overflow-y-auto' : 'landscape-shell min-h-screen'}`}>
      <PlayScenery />

      <header className="relative z-10 flex items-center justify-between gap-4 pb-3 play-safe-x play-safe-t">
        <div className="landscape-heading">
          {/* Nhúng trong trình soạn thảo thì không thêm h1 thứ hai vào trang giáo viên. */}
          {embedded ? <p className="font-display text-xl font-extrabold">{title}</p> : <h1 className="font-display text-xl font-extrabold">{title}</h1>}
          <p className="text-play-ink-soft">{viText.player.progressLabel(progress.current, progress.total)}</p>
        </div>
        <div className="landscape-tools flex items-center gap-4 font-bold">
          {showTimer ? <p role="timer">{viText.player.secondsLeft(remainingSeconds)}</p> : null}
          {typeof score === 'number' ? <p>{viText.player.score(score)}</p> : null}
          {extraControls}
          {onPause ? (
            <button type="button" onClick={onPause} className="min-h-[var(--play-min-touch)] rounded-xl border-2 border-play-outline px-4 text-base">
              {viText.player.pause.button}
            </button>
          ) : null}
          {mascot ? <div className="landscape-decoration">{mascot}</div> : null}
        </div>
      </header>
      <main className="relative z-10 flex flex-1 flex-col play-safe-x [--play-pad-x:0px]">
        <div className="landscape-board flex flex-1 flex-col w-full rounded-3xl border-4 border-play-outline bg-play-surface/90 shadow-xl backdrop-blur-xs overflow-hidden">
          <TouchFx answered={answered} />
          <JourneyTrack done={progress.current - (answered ? 0 : 1)} total={progress.total} cheer={cheer} />
          {children}
        </div>
      </main>
      <ShellFooter feedback={feedback} showHotkeyHint={showHotkeyHint} />

      <LivelyMascot answered={answered} cheer={cheer} encourage={encourage} quiet={quiet} voice={voice}
        className="landscape-decoration hidden md:block absolute bottom-3 right-3 z-20 text-center" />
    </div>
  )
}
