import type { LiveArenaLeaderboardEntry } from './presentationTypes'

export interface LeaderboardDisplayViewProps {
  entries: LiveArenaLeaderboardEntry[]
  team?: boolean
}

const scoreFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

/**
 * Hiển thị bảng xếp hạng phòng trên màn chiếu.
 */
export function LeaderboardDisplayView({ entries, team = false }: LeaderboardDisplayViewProps) {
  return (
    <section className="w-full max-w-3xl space-y-6 rounded-3xl border border-slate-700 bg-slate-900 p-4 sm:p-8">
      <h2 className="text-4xl font-extrabold text-center text-amber-400 tracking-wide mb-6">
        {team ? 'Xếp hạng đội' : 'Xếp hạng cá nhân'}
      </h2>

      {entries.length === 0 ? (
        <p className="text-xl text-center text-slate-400 italic py-8">
          Chưa có điểm số nào được ghi nhận.
        </p>
      ) : (
        <ol aria-label={team ? 'Xếp hạng đội' : 'Xếp hạng cá nhân'} className="divide-y divide-slate-700">
          {entries.map((entry) => (
            <li
              key={entry.rank}
              className={`my-1 flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-3.5 text-xl sm:px-4 sm:text-2xl ${
                entry.rank === 1
                  ? 'bg-amber-500/20 text-amber-300 font-extrabold'
                  : entry.rank === 2
                    ? 'bg-slate-300/20 text-slate-200 font-bold'
                    : entry.rank === 3
                      ? 'bg-amber-700/20 text-amber-500 font-bold'
                      : 'text-white'
              }`}
            >
              <div className="flex items-center gap-4">
                <span className="font-mono text-3xl font-black w-12 text-center">#{entry.rank}</span>
                <span className="break-words font-bold">{entry.name}</span>
              </div>
              <span className="font-mono font-black text-3xl text-right">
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
