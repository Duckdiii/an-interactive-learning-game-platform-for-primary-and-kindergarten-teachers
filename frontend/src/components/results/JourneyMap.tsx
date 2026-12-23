import type { CSSProperties, KeyboardEvent } from 'react'
import { viText } from '../../constants/viText'
import type { QuestionInsight } from '../../services/home'
import { stationTone, toPercent } from '../../utils/insights'
import type { StationTone } from '../../utils/insights'
import { journeyLayout, MAP_WIDTH } from '../../utils/journeyLayout'
import { Bridge, Bush, Chest, Cloud, Flowers, House, Pine, Rabbit, River, Rock, RoundTree, Sun } from './JourneyArt'

const text = viText.results

const TONE: Record<StationTone, { fill: string; edge: string; ink: string }> = {
  good: { fill: 'var(--color-journey-good)', edge: 'var(--color-journey-good-edge)', ink: '#ffffff' },
  fair: { fill: 'var(--color-journey-fair)', edge: 'var(--color-journey-fair-edge)', ink: 'var(--color-sun-ink)' },
  review: { fill: 'var(--color-journey-review)', edge: 'var(--color-journey-review-edge)', ink: '#ffffff' },
}

interface JourneyMapProps {
  questions: ReadonlyArray<QuestionInsight>
  completionRate: number
  selectedId: string | null
  ambientPaused?: boolean
  onSelect: (questionId: string, source: SVGGElement) => void
}

/** Bản đồ hành trình: mỗi câu là một trạm trên đường mòn (bản vẽ Figma "F8 Kết quả – Hành trình"). */
export default function JourneyMap({ questions, completionRate, selectedId, ambientPaused = false, onSelect }: JourneyMapProps) {
  const ordered = [...questions].sort((a, b) => a.order - b.order)
  const layout = journeyLayout(ordered.length)
  const { height, start, finish } = layout
  const rows = layout.crossings.length + 1

  return (
    // Màn hẹp thì cuộn ngang thay vì thu nhỏ biển trạm dưới cỡ bấm được.
    <div
      data-results-ambient-paused={ambientPaused || undefined}
      className="overflow-x-auto rounded-card border-4 border-journey-path-edge bg-journey-grass shadow-card"
    >
      <svg viewBox={`0 0 ${MAP_WIDTH} ${height}`} className="block h-auto w-full min-w-[600px]" role="group" aria-label={text.mapLabel(ordered.length)}>
        <g aria-hidden="true">
          <rect width={MAP_WIDTH} height={height} fill="var(--color-journey-grass)" />
          <rect width={MAP_WIDTH} height="130" fill="var(--color-journey-sky)" />
          <path d="M0 120 Q120 62 240 110 Q360 52 480 104 Q600 62 760 98 L760 160 L0 160 Z" fill="var(--color-journey-hill-far)" />
          <path d="M0 146 Q150 100 300 138 Q470 104 620 142 Q700 124 760 134 L760 180 L0 180 Z" fill="var(--color-journey-hill)" />
          <ellipse cx="560" cy="200" rx="70" ry="12" fill="var(--color-journey-grass-light)" />
          <ellipse cx="520" cy={height - 35} rx="110" ry="18" fill="var(--color-journey-grass-light)" />
          {layout.crossings.map((crossing) => (
            <River key={crossing.y} y={crossing.y} />
          ))}
          <path d={layout.path} stroke="var(--color-journey-path-edge)" strokeWidth="44" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={layout.path} stroke="var(--color-journey-path)" strokeWidth="34" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path className="journey-trail-dots" d={layout.path} stroke="#e2c38d" strokeWidth="5" strokeDasharray="1 18" fill="none" strokeLinecap="round" />
          {layout.crossings.map((crossing) => (
            <Bridge key={crossing.y} {...crossing} />
          ))}

          <Sun x={664} y={18} />
          <Cloud x={80} y={28} variant="slow" />
          <Cloud x={420} y={46} variant="fast" />
          <Pine x={196} y={96} />
          <Pine x={226} y={112} />
          <Pine x={556} y={98} />
          <RoundTree x={362} y={104} />

          <Bush x={112} y={height - 54} />
          <Bush x={556} y={height - 50} />
          <Rock x={330} y={height - 34} />
          <Flowers x={220} y={height - 50} />
          <Flowers x={650} y={height - 34} />
          <Flowers x={24} y={height - 28} />
          <Rabbit x={404} y={height - 58} />
          {/* Một hàng thì góc dưới trái đã có nhà và nhãn Xuất phát. */}
          {rows > 1 ? <RoundTree x={finish.x > MAP_WIDTH / 2 ? 20 : 692} y={height - 88} /> : null}

          <House x={start.x - 42} y={start.y - 78} />
          <Label x={start.x} y={start.y + 12} width={76} label={text.mapStart} />
          <Chest x={finish.x - 44} y={finish.y - 70} />
          <Label x={finish.x} y={finish.y + 8} width={104} label={text.mapFinish(toPercent(completionRate))} tone="gold" />
        </g>

        {ordered.map((question, index) => (
          <Station
            key={question.questionId}
            question={question}
            index={index}
            x={layout.stations[index].x}
            y={layout.stations[index].y}
            selected={question.questionId === selectedId}
            onSelect={(source) => onSelect(question.questionId, source)}
          />
        ))}
      </svg>
    </div>
  )
}

function Label({ x, y, width, label, tone }: { x: number; y: number; width: number; label: string; tone?: 'gold' }) {
  return (
    <g>
      <rect
        x={x - width / 2}
        y={y}
        width={width}
        height="22"
        rx="11"
        fill={tone ? '#fff3b0' : '#ffffff'}
        stroke={tone ? '#c98a12' : 'var(--color-journey-path-edge)'}
        strokeWidth="2"
      />
      <text x={x} y={y + 15.5} textAnchor="middle" fontSize="12" fontWeight="800" fill={tone ? '#4a3a00' : 'var(--color-ink)'}>
        {label}
      </text>
    </g>
  )
}

interface StationProps {
  question: QuestionInsight
  index: number
  x: number
  y: number
  selected: boolean
  onSelect: (source: SVGGElement) => void
}

function Station({ question, index, x, y, selected, onSelect }: StationProps) {
  const tone = stationTone(question)
  const colors = TONE[tone]
  const percent = toPercent(question.correctRate)
  const review = tone === 'review'
  const popStyle = { '--station-delay': `${Math.min(index, 12) * 70}ms` } as CSSProperties

  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onSelect(event.currentTarget)
  }

  return (
    <g
      className="journey-station"
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${text.questionLabel(question.order, question.text, percent)}${review ? `, ${text.stationReview}` : ''}. ${text.detailOpen(question.order)}`}
      onClick={(event) => onSelect(event.currentTarget)}
      onKeyDown={onKeyDown}
      transform={`translate(${x - 36} ${y - 100})`}
    >
      <title>{question.text}</title>
      <g className="journey-station-pop" style={popStyle}>
        <ellipse className="journey-halo" cx="36" cy="100" rx="34" ry="10" fill="#fff3b0" fillOpacity=".85" stroke="#c98a12" strokeWidth="3" strokeDasharray="6 4" />
        <ellipse cx="36" cy="100" rx="18" ry="4" fill="#000" fillOpacity=".15" />
        <rect x="32" y="44" width="8" height="56" rx="2" fill="#8a5a2b" />
        <path d="M26 100 q4 -10 6 -2 q3 -12 6 0 q3 -9 6 2 z" fill="#4f9a3a" />
        {review ? (
          <g transform="translate(58 -14)">
            <line x1="3" y1="2" x2="3" y2="50" stroke="#5f5e5a" strokeWidth="3" strokeLinecap="round" />
            <path className="journey-flag" d="M4 4 Q14 0 20 6 Q25 10 29 8 L29 24 Q24 27 19 22 Q13 17 4 20 Z" fill="var(--color-pin-red)" />
          </g>
        ) : null}
        <g className="journey-board">
          <rect className="journey-focus" x="0" y="2" width="72" height="72" rx="16" fill="none" stroke="var(--color-ink)" strokeWidth="3" />
          <rect x="6" y="11" width="60" height="44" rx="12" fill="#000" fillOpacity=".18" />
          <rect x="6" y="8" width="60" height="44" rx="12" fill={colors.fill} stroke={colors.edge} strokeWidth="3" />
          <text x="36" y="40" textAnchor="middle" fontFamily="var(--font-display)" fontSize="28" fontWeight="800" fill={colors.ink}>
            {question.order}
          </text>
          <rect x="12" y="48" width="48" height="20" rx="10" fill={review ? '#fff4e5' : '#ffffff'} stroke={review ? colors.fill : 'var(--color-journey-path-edge)'} strokeWidth="2" />
          <text x="36" y="62" textAnchor="middle" fontSize="12" fontWeight="800" fill={review ? colors.edge : 'var(--color-ink)'}>
            {percent}%
          </text>
        </g>
      </g>
    </g>
  )
}
