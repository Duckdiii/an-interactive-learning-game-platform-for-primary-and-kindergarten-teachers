import { viText } from '../../constants/viText'
import { ownedStickers } from '../../utils/stickerStorage'
import { STICKERS } from './stickers'

/** Bộ sưu tập của máy này; đóng mặc định để không đẩy nút "Chơi lại" ra ngoài màn. */
export default function StickerBook() {
  const owned = new Set(ownedStickers())
  const count = STICKERS.filter((sticker) => owned.has(sticker.id)).length

  if (count === 0) return null

  return (
    <details className="w-full rounded-2xl border-2 border-play-outline bg-play-surface p-3 text-center text-play-ink">
      <summary className="min-h-[var(--play-min-touch)] cursor-pointer content-center text-lg font-bold">{viText.player.stickers.book(count, STICKERS.length)}</summary>
      <ul className="mt-2 grid grid-cols-6 items-center gap-1 text-3xl">
        {STICKERS.map((sticker) => owned.has(sticker.id)
          ? <li key={sticker.id} role="img" aria-label={sticker.name} title={sticker.name}>{sticker.icon}</li>
          : <li key={sticker.id} role="img" aria-label={viText.player.stickers.locked} className="grid aspect-square place-items-center rounded-full border-2 border-dashed border-play-outline text-lg font-bold opacity-40">?</li>)}
      </ul>
    </details>
  )
}
