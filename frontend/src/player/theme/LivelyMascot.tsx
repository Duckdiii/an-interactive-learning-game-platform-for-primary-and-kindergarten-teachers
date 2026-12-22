import { useEffect, useRef, useState } from 'react'
import { viText } from '../../constants/viText'
import { watchNarration } from '../../games/common/narrationActivity'
import { speakText } from '../audio/optionSpeech'
import { useTheme } from './useTheme'

const IDLE_MS = 10_000
/** Chờ tiếng chuông và tiếng đáp án bắt đầu trước, để nhân vật không nói chồng lên. */
const SPEAK_DELAY_MS = 600

type Line = keyof typeof viText.player.mascotLines

interface LivelyMascotProps {
  answered?: boolean
  cheer?: boolean
  encourage?: boolean
  /** Đang tạm dừng hoặc bị che: không gọi trẻ. */
  quiet?: boolean
  /** Nói thành tiếng. Tắt ở xem thử và phòng thi đấu (cả lớp nhiều máy cùng nói). */
  voice?: boolean
  className: string
}

/** Linh vật góc màn: nghiêng theo tay trẻ, reo khi đúng, động viên khi sai, gọi một lần khi trẻ đứng yên lâu. */
export default function LivelyMascot({ answered = false, cheer = false, encourage = false, quiet = false, voice = false, className }: LivelyMascotProps) {
  const { mascotAvatar } = useTheme()
  const look = useRef<HTMLSpanElement>(null)
  const [called, setCalled] = useState(false)
  const line: Line | null = cheer ? 'cheer' : encourage ? 'encourage' : called && !answered && !quiet ? 'call' : null
  const [pick] = useState(() => Math.random())
  const options = line ? viText.player.mascotLines[line] : null
  const words = options ? options[Math.floor(pick * options.length)] : null

  // Ghi thẳng vào style: tay di chuyển liên tục, không dựng lại cả khung.
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const follow = (event: PointerEvent) => {
      const node = look.current
      if (!node) return
      const box = node.getBoundingClientRect()
      const x = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / 320))
      const y = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / 320))
      node.style.transform = `translate(${x * 6}px, ${y * 6}px) rotate(${x * 16}deg)`
    }
    window.addEventListener('pointermove', follow)
    window.addEventListener('pointerdown', follow)
    return () => {
      window.removeEventListener('pointermove', follow)
      window.removeEventListener('pointerdown', follow)
    }
  }, [])

  // Mỗi lần khung dựng (mỗi câu) chỉ gọi một lần, để không lải nhải.
  useEffect(() => {
    if (answered || quiet || called) return
    let timer = window.setTimeout(() => setCalled(true), IDLE_MS)
    const restart = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setCalled(true), IDLE_MS)
    }
    window.addEventListener('pointerdown', restart)
    window.addEventListener('keydown', restart)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', restart)
      window.removeEventListener('keydown', restart)
    }
  }, [answered, quiet, called])

  // Lời đã nói rồi thì tạm dừng xong chơi tiếp không nói lại.
  const spoken = useRef<string>(null)
  useEffect(() => {
    if (!voice || quiet || !words || spoken.current === words) return
    let unwatch: (() => void) | undefined
    const timer = window.setTimeout(() => {
      // Đang đọc đề, đáp án hay tiếng chấm thì đợi đọc xong: speakText sẽ cắt ngang tiếng đang đọc.
      unwatch = watchNarration((reading) => {
        if (reading || spoken.current === words || globalThis.speechSynthesis?.speaking) return
        spoken.current = words
        speakText(words, 'vi-VN')
      })
    }, SPEAK_DELAY_MS)
    return () => {
      window.clearTimeout(timer)
      unwatch?.()
    }
  }, [voice, quiet, words])

  if (!mascotAvatar) return null

  return (
    <div aria-hidden="true" data-mascot-line={line ?? undefined} className={`pointer-events-none select-none ${className}`}>
      {words ? <p className="mascot-bubble">{words}</p> : null}
      <span ref={look} className="mascot-look">
        <span className={`inline-block ${line === 'cheer' ? 'mascot-hop' : line ? 'mascot-wave' : 'animate-mascot-idle'}`}>
          <img src={mascotAvatar} alt="" className="h-14 w-14 drop-shadow-md sm:h-18 sm:w-18" />
        </span>
      </span>
    </div>
  )
}
