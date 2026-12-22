import { viText } from '../../constants/viText'
import { useCompactLandscape } from '../../games/common/useCompactLandscape'
import { PLATFORM_MASCOT } from './themes'
import { useTheme } from './useTheme'

/**
 * Đường hành trình: mỗi câu làm xong thì nhân vật tiến một chặng về đích, câu cuối thì tới nơi. Sai cũng tiến, để trẻ nào
 * cũng về được đích; đúng thì có thêm tia sáng. Màn thấp (điện thoại xoay ngang) thì bỏ để chừa chỗ cho câu hỏi.
 */
// Emoji quay mặt sang trái: lật lại cho khớp hướng đi.
const FACES_LEFT: ReadonlySet<string> = new Set(['🐢'])

export default function JourneyTrack({ done, total, cheer }: { done: number; total: number; cheer: boolean }) {
  const { journeyGoal, mascotBase } = useTheme()
  const compact = useCompactLandscape()
  const walker = mascotBase ?? PLATFORM_MASCOT

  if (compact || total < 1) return null

  const arrived = done >= total

  return (
    <div role="img" aria-label={viText.player.journey(done, total)} className="journey" data-arrived={arrived || undefined}>
      <div aria-hidden="true" className="journey-road">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className="journey-stop" data-done={index < done || undefined} style={{ left: `${((index + 1) / total) * 100}%` }} />
        ))}
        <span className="journey-walker" style={{ left: `${(done / total) * 100}%` }}>
          <span key={done} className={done > 0 ? 'journey-step' : undefined}>
            <span className={FACES_LEFT.has(walker) ? 'inline-block -scale-x-100' : undefined}>{walker}</span>
          </span>
          {cheer ? <span className="journey-spark">✨</span> : null}
        </span>
      </div>
      <span aria-hidden="true" className="journey-goal">{arrived ? '🎉' : ''}{journeyGoal}</span>
    </div>
  )
}
