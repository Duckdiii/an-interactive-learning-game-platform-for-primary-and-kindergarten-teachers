import { useEffect } from 'react'
import { Howl } from 'howler'
import { howlNarration } from '../../games/common/narrationActivity'
import { audioSource } from '../../services/pipeline/audioSource'

/** Tự đọc đề bài một lần khi vào câu (đổi `audioUrl` thì đọc câu mới); dọn khi đổi câu hoặc đóng. Nút "Nghe lại" vẫn do renderer lo. */
export function useAutoReadPrompt(audioUrl: string | undefined, enabled: boolean) {
  useEffect(() => {
    if (!audioUrl || !enabled) return
    const narration = howlNarration()
    const howl = new Howl({ src: [audioSource(audioUrl)], ...narration.events })
    howl.play()

    return () => {
      narration.dispose()
      howl.stop()
      howl.unload()
    }
  }, [audioUrl, enabled])
}
