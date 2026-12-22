import type { LiveArenaLeaderboardEntry } from './presentationTypes'

export interface LeaderboardDisplayViewProps {
  entries: LiveArenaLeaderboardEntry[]
  team?: boolean
}

const MEDALS = ['🥇', '🥈', '🥉']
// Hạng nhì đứng trái, hạng nhất giữa và cao nhất; thứ tự trong danh sách vẫn theo hạng.
const PODIUM = ['col-start-2 row-start-1 min-h-52', 'col-start-1 row-start-1 min-h-44', 'col-start-3 row-start-1 min-h-40']
const scoreFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

/**
 * Hiển thị bảng xếp hạng phòng trên màn chiếu.
 */
export function LeaderboardDisplayView({ entries, team = false }: LeaderboardDisplayViewProps) {
  return (
    <section className="w-full max-w-3xl space-y-3 rounded-3xl border border-slate-700 bg-slate-900 p-4">
      <h2 className="text-4xl font-extrabold text-center text-amber-400 tracking-wide">
        {team ? 'Xếp hạng đội' : 'Xếp hạng cá nhân'}
      </h2>

      {entries.length === 0 ? (
        <p className="text-xl text-center text-slate-400 italic py-8">
          Chưa có điểm số nào được ghi nhận.
        </p>
      ) : (
        <ol aria-label={team ? 'Xếp hạng đội' : 'Xếp hạng cá nhân'} className="grid grid-cols-3 items-end gap-2">
          {entries.map((entry) => (
            <li
              key={entry.rank}
              style={{ animationDelay: `${(entries.length - entry.rank) * 120}ms` }}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xl motion-safe:animate-[room-hop-in_0.5s_ease-out_backwards] sm:px-4 sm:text-2xl ${
                entry.rank > 3 ? 'col-span-3 flex-wrap justify-between' : `flex-col justify-end text-center ${PODIUM[entry.rank - 1]}`
              } ${
                entry.rank === 1
                  ? 'bg-amber-500/20 text-amber-300 font-extrabold'
                  : entry.rank === 2
                    ? 'bg-slate-300/20 text-slate-200 font-bold'
                    : entry.rank === 3
                      ? 'bg-amber-700/20 text-amber-500 font-bold'
                      : 'text-white'
              }`}
            >
              <div className={`flex items-center gap-2 ${entry.rank > 3 ? '' : 'flex-col'}`}>
                <span className="font-mono text-3xl font-black text-center">{entry.rank <= 3 ? MEDALS[entry.rank - 1] : `#${entry.rank}`}</span>
                {entry.avatar ? <span aria-hidden="true" className="text-4xl">{entry.avatar}</span> : null}
                <span className="break-words font-bold">{entry.name}</span>
              </div>
              <span className="font-mono font-black text-3xl">
                {scoreFormat.format(entry.score)} <span className="text-lg font-normal text-slate-400">{team ? 'điểm trung bình' : 'điểm'}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export default LeaderboardDisplayView
