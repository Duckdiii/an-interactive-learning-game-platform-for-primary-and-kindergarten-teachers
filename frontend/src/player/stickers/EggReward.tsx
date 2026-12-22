import { useState } from 'react'
import { viText } from '../../constants/viText'
import { openedReward, openEgg } from '../../utils/stickerStorage'
import { speakText } from '../audio/optionSpeech'
import StickerBook from './StickerBook'
import { STICKER_IDS, STICKERS } from './stickers'

/** Chơi xong thì chạm quả trứng để nhận một sticker. `playKey` giữ cho mỗi lượt chơi chỉ một quả. */
export default function EggReward({ playKey }: { playKey: string }) {
  const [reward, setReward] = useState(() => openedReward(playKey))
  const sticker = STICKERS.find((item) => item.id === reward?.stickerId)

  const open = () => {
    const next = openEgg(playKey, STICKER_IDS)
    setReward(next)
    // Trẻ chưa biết đọc vẫn biết mình nhận được gì.
    speakText(STICKERS.find((item) => item.id === next.stickerId)?.name ?? '', 'vi-VN')
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-3 text-center">
      {sticker ? (
        <p role="status" className="flex flex-col items-center gap-1 font-bold">
          <span aria-hidden="true" className="egg-sticker text-7xl">{sticker.icon}</span>
          <span className="text-xl">{sticker.name}</span>
          <span>{reward?.isNew ? viText.player.stickers.isNew : viText.player.stickers.repeat}</span>
        </p>
      ) : (
        <button type="button" onClick={open} className="flex flex-col items-center font-bold">
          <span aria-hidden="true" className="egg-wobble text-7xl">🥚</span>
          <span className="text-xl">{viText.player.stickers.open}</span>
        </button>
      )}
      <StickerBook />
    </div>
  )
}
