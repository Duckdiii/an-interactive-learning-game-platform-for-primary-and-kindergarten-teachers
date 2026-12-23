import { audioSource } from '../../services/pipeline/audioSource'
import { soundPath } from '../../services/pipeline/soundCatalog'
import type { PresentationMusic } from '../../types/game-dsl.types'

const MUSIC_LABELS: Record<PresentationMusic, string> = {
  'music.happy': 'Vui tươi', 'music.cute': 'Dễ thương', 'music.calm': 'Êm dịu',
  'music.playful': 'Tinh nghịch', 'music.energetic': 'Sôi động', none: 'Không nhạc',
}

/** Chọn nhạc nền kèm nghe thử; `autoUrl` là bản sẽ phát khi để "Tự chọn theo nền". */
export default function MusicPicker({ autoUrl, music, onChange }: { autoUrl: string; music?: PresentationMusic; onChange: (music?: PresentationMusic) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
        Nhạc nền
        <select value={music ?? ''} onChange={(event) => onChange((event.target.value || undefined) as PresentationMusic | undefined)}
          className="min-h-9 rounded-lg border border-ink/15 bg-white px-2 text-xs font-bold text-ink">
          <option value="">Tự chọn theo nền</option>
          {Object.entries(MUSIC_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {music === 'none' ? null : (
        <audio aria-label="Nghe thử nhạc nền" controls preload="none" src={audioSource(music ? soundPath('music', music) ?? '' : autoUrl)} className="h-9 max-w-full" />
      )}
    </div>
  )
}
