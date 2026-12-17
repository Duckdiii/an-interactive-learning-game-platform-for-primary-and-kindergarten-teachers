import { teamImage } from './teams'

interface TeamPickerProps {
  legend: string
  teams: { teamId: string; teamName: string }[]
  value: string
  disabled?: boolean
  onPick: (teamId: string) => void
}

/** Thẻ đội to để bé bấm chọn; là radio thật nên bàn phím và trình đọc màn hình dùng được. */
export default function TeamPicker({ legend, teams, value, disabled, onPick }: TeamPickerProps) {
  return (
    <fieldset disabled={disabled} className="grid grid-cols-2 gap-3 disabled:opacity-50">
      <legend className="mb-2 font-bold">{legend}</legend>
      {teams.map((team) => (
        <label key={team.teamId} className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-4 border-play-outline bg-play-surface p-2 font-bold has-checked:border-play-primary has-focus-visible:outline-4">
          <input type="radio" name="live-room-team" className="sr-only" checked={value === team.teamId} onChange={() => onPick(team.teamId)} />
          {teamImage(team.teamName) ? <img src={teamImage(team.teamName)} alt="" className="size-20 object-contain" /> : null}
          {team.teamName}
        </label>
      ))}
    </fieldset>
  )
}
