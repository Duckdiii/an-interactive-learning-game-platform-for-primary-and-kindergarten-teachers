import type { CSSProperties } from 'react'
import { viText } from '../../constants/viText'
import { ConfettiEffect } from '../../games/common/ConfettiEffect'

/** Pháo giấy khi đúng; đúng liên tiếp thì pháo dày hơn và hiện số chuỗi to dần (tới 5 là hết cỡ). */
export default function StreakCelebration({ active, streak, vars }: { active: boolean; streak: number; vars?: CSSProperties }) {
  const level = Math.min(Math.max(streak, 1), 5)

  return (
    <>
      <ConfettiEffect active={active} count={70 + (level - 1) * 35} />
      {active && streak >= 2 ? (
        <p aria-hidden="true" data-testid="streak-pop" className="streak-pop" style={{ ...vars, fontSize: `${1.5 + level * 0.5}rem` }}>
          {viText.player.streakPop(streak)}
        </p>
      ) : null}
    </>
  )
}
