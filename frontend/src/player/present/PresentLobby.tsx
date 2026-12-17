import { gradeLevelLabel, subjectLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import type { GameResponse } from '../../types/game-response.types'
import Mascot from '../theme/Mascot'
import FitToHeight from './FitToHeight'

const text = viText.present.lobby
const chip = 'rounded-full bg-play-surface px-5 py-2 text-2xl font-extrabold text-play-ink ring-2 ring-play-outline'

// Tv-Lobby (SPEC A1): màn chờ trước khi chơi, cả lớp nhìn lên tivi. Nút của giáo viên nằm ở thanh dưới (PresentShell).
export default function PresentLobby({ game }: { game: GameResponse }) {
  return (
    <FitToHeight centered>
      <div className="flex flex-col items-center gap-5 px-12 py-6 text-center">
        <p className="rounded-full bg-play-primary px-6 py-2 text-3xl font-extrabold text-play-primary-ink">{text.mode}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <span className={chip}>{subjectLabel(game.metadata.subject)}</span>
          <span className={chip}>{gradeLevelLabel(game.metadata.gradeLevel)}</span>
          <span className={chip}>{text.questionCount.replace('{n}', String(game.questions.length))}</span>
        </div>
        <h1 className={`w-full text-balance font-display font-extrabold leading-tight [overflow-wrap:anywhere] ${game.metadata.title.length > 56 ? 'text-5xl' : 'text-7xl'}`}>
          {game.metadata.title}
        </h1>
        <Mascot state="greet" className="text-8xl" />
        <p className="text-4xl font-bold text-play-ink-soft">{text.ready}</p>
        <p className="text-2xl font-bold text-play-ink-soft">{text.modeNote}</p>
      </div>
    </FitToHeight>
  )
}
