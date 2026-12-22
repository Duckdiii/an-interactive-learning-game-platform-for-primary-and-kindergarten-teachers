import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type Konva from 'konva'
import { Arrow, Circle, Group, Image as KonvaImage, Layer, Line, Rect, Star, Text } from 'react-konva'
import useImage from 'use-image'
import type { CpfEntity, CpfGame, CpfRule, CpfSimpleAction, CpfStudentGame } from '../../types/cpf-game.types'
import { speakVietnamese } from '../../services/pipeline/assetBank'
import { ConfettiEffect } from '../common/ConfettiEffect'
import { measureWrappedTextHeight } from '../common/measureText'
import { DEFAULT_PALETTE } from '../common/palette'
import ResponsiveStage from '../common/ResponsiveStage'
import { soundBus } from '../common/sound'
import { playOrchardCue } from '../common/orchardCues'
import { useCanvasFont } from '../common/useCanvasFont'
import { useReducedMotionPreference } from '../common/useAnimationTime'
import { wiggle as gentleWiggle } from '../common/motion'
import { assetUrl, facesLeft, fallbackColor, musicIdFor, objectSoundUrl } from './cpfAssets'
import { useCpfMusic } from './cpfMusic'
import { DEFAULT_FRAME, WORLD_FRAMES } from './palette'
import { playObjectSound, stopObjectSound } from './cpfObjectSound'
import {
  applyCheck,
  currentRound,
  endReveal,
  initialState,
  localGrader,
  type CpfCheckResult,
  type CpfGrader,
  type CpfPick,
  type CpfRoundResult,
  type CpfState,
} from './cpfEngine'
import { CPF_HUD_HEIGHT, CPF_MUSIC_BUTTON, CPF_PROMPT_BOX, CPF_STAGE_HEIGHT, CPF_STAGE_WIDTH, fitPromptFontSize, progressX, regionBox } from './cpfLayout'
import { boxOf, buildInstances, clampX, instanceAt, shooterPose, snapZone, stepMotion, stepWalker, touching, traceShot, type CpfInstance, type WalkGoal } from './cpfScene'

/**
 * Renderer CPF Game v2.0.0 (docs/cpf-game-v2.0.0.md). Prop theo `mode` như các renderer khác (.claude/rules/canvas-engine.md):
 * - preview: giáo viên xem thử, chấm cục bộ bằng answerKey.
 * - play: học sinh chơi, KHÔNG có answerKey; cha chấm qua `onAnswered` (Backend) và trả kèm đáp án đúng khi cần chỉ cho trẻ.
 * - review: xem lại, khóa sẵn, làm sáng đáp án đúng của màn `roundIndex`.
 */
export type CpfRendererProps =
  | { mode: 'preview'; game: CpfGame; onFinished?: (results: CpfRoundResult[]) => void; viewportControls?: ReactNode }
  | { mode: 'play'; game: CpfStudentGame; onAnswered: CpfGrader; onFinished?: (results: CpfRoundResult[]) => void }
  | { mode: 'review'; game: CpfGame; roundIndex?: number }

const LABEL_OVERHANG = 24
const REVEAL_MS = 1500
const EFFECT_MS = 800
const IMPACT_MS = 180
const SHOT_SPEED = 900
const MIN_PULL = 30
const HUD_AUDIO = { x: 20, y: 20, size: 70 }
const OBJECT_SOUND_LEAD_MS = 350
const FINISH_AFTER_FEEDBACK_MS = 550

function clearQueuedSounds(timers: Set<ReturnType<typeof setTimeout>>) {
  for (const timer of timers) clearTimeout(timer)
  timers.clear()
  stopObjectSound()
}

interface Effect {
  id: number
  name: 'STARS' | 'POP' | 'GLOW' | 'WIGGLE' | 'CONFETTI' | 'IMPACT'
  x: number
  y: number
  radius: number
  key?: string
  start: number
}

interface Shot {
  ruleIndex: number
  x: number
  y: number
  vx: number
  vy: number
}

export default function CpfRenderer(props: CpfRendererProps) {
  const { game, mode } = props
  const viewportControls = props.mode === 'preview' ? props.viewportControls : undefined
  const fitted = viewportControls !== undefined
  const font = useCanvasFont()
  const frame = WORLD_FRAMES[game.world.backgroundId] ?? DEFAULT_FRAME
  const reducedMotion = useReducedMotionPreference()
  // Nhạc nền: chơi thật thì bật sẵn; xem trước trong trình sửa thì tắt sẵn (giáo viên tự bật); xem lại thì không có nhạc.
  const music = useCpfMusic(mode === 'review' ? undefined : (assetUrl(musicIdFor(game.world)) ?? undefined), mode === 'play')
  const speechRef = useRef(0)
  const speak = (text: string) => {
    const id = ++speechRef.current
    music.duck(true)
    // speakVietnamese hủy câu đang đọc dở: lời cũ báo xong muộn không được trả nhạc to lại khi câu mới còn đang đọc.
    speakVietnamese(text, () => {
      if (speechRef.current === id) music.duck(false)
    })
  }
  const entities = useMemo(() => new Map<string, CpfEntity>(game.entities.map((e) => [e.id, e])), [game])
  const tapTargets = useMemo(() => new Set(game.rules.flatMap((r) => r.on.type === 'TAP' ? [r.on.target] : [])), [game])
  const grader: CpfGrader = useMemo(
    () => (props.mode === 'play' ? props.onAnswered : localGrader(props.game)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.mode, props.game, props.mode === 'play' ? props.onAnswered : null],
  )
  const reviewRound = props.mode === 'review' ? (props.roundIndex ?? 0) : 0

  const [state, setState] = useState<CpfState>(() => ({ ...initialState(), roundIndex: reviewRound }))
  const [score, setScore] = useState(0)
  const [progress, setProgress] = useState(0)
  const [, setFrame] = useState(0)
  const [aim, setAim] = useState<{ from: { x: number; y: number }; to: { x: number; y: number } } | null>(null)
  const [celebrate, setCelebrate] = useState(false)

  const instancesRef = useRef<CpfInstance[]>(buildInstances(game, reviewRound, 0))
  const effectsRef = useRef<Effect[]>([])
  const shotRef = useRef<Shot | null>(null)
  // Hướng và lúc bắn gần nhất: cung giữ hướng đó và giật lại một nhịp.
  const lastShotRef = useRef<{ dir: { x: number; y: number }; at: number } | null>(null)
  const dragRef = useRef<{ key: string; dx: number; dy: number } | null>(null)
  // TAP_MOVE: chỗ trẻ vừa chạm (và vật lựa chọn được chạm, nếu có) mà nhân vật đang chạy tới.
  const walkRef = useRef<WalkGoal | null>(null)
  const walkerId = useMemo(() => game.entities.find((e) => e.control === 'TAP_MOVE')?.id, [game])
  // Luật bắn của ná (AIM_SHOOT) và vật làm bia, để vẽ đường ngắm dự đoán.
  const aimRule = useMemo(() => {
    const index = game.rules.findIndex(
      (r) => r.on.type === 'COLLIDE' && (entities.get(r.on.a)?.control === 'AIM_SHOOT' || entities.get(r.on.b)?.control === 'AIM_SHOOT'),
    )
    const on = game.rules[index]?.on
    if (!on || on.type !== 'COLLIDE') return null
    return { index, targetId: entities.get(on.a)?.control === 'AIM_SHOOT' ? on.b : on.a }
  }, [game, entities])
  const busyRef = useRef(false)
  const stateRef = useRef(state)
  stateRef.current = state
  const effectSeq = useRef(0)
  const progressRef = useRef(progress)
  progressRef.current = progress
  const soundTimersRef = useRef(new Set<ReturnType<typeof setTimeout>>())
  const finishSoundAt = useRef(0)
  const activeRef = useRef(true)

  // Rời game thì không để tiếng vật hay tiếng phản hồi đang chờ phát lạc sang màn khác.
  useEffect(() => {
    activeRef.current = true
    const timers = soundTimersRef.current
    return () => {
      activeRef.current = false
      clearQueuedSounds(timers)
    }
  }, [])

  const round = currentRound(game, state)
  const locked = mode === 'review' || state.phase !== 'playing'
  const roundLabel = `${Math.min(state.roundIndex + 1, game.content.rounds.length)}/${game.content.rounds.length}`
  const caption = state.phase === 'finished' ? 'Hoàn thành! Bé giỏi quá!' : (round?.prompt ?? '')

  // review: theo màn cha chỉ định (cha có thể đổi roundIndex mà không dựng lại component).
  useEffect(() => {
    if (mode === 'review') setState((s) => ({ ...s, roundIndex: reviewRound }))
  }, [mode, reviewRound])

  // Màn mới: dựng lại vật theo màn và số nấc đã đi. review không chạy chuyển động nên đặt vật ở chỗ đứng (vật STREAM
  // xếp hàng ngoài màn sẽ không nhìn thấy).
  useEffect(() => {
    const built = buildInstances(game, state.roundIndex, progressRef.current)
    instancesRef.current = mode === 'review' ? built.map((i) => ({ ...i, y: i.homeY })) : built
    shotRef.current = null
    lastShotRef.current = null
    walkRef.current = null
    setFrame((f) => f + 1)
  }, [game, state.roundIndex, mode])

  // Sang màn mới: màn trượt vào như các game thường (lớp question-in trong index.css, tự tắt khi giảm chuyển động).
  // Gắn lại lớp thay vì đổi key để không dựng lại Stage (ảnh Konva phải tải lại, màn chớp trống).
  const sceneRef = useRef<HTMLDivElement>(null)
  const shownRoundRef = useRef(state.roundIndex)
  useEffect(() => {
    const el = sceneRef.current
    if (shownRoundRef.current === state.roundIndex || !el) return
    shownRoundRef.current = state.roundIndex
    if (mode === 'review') return
    el.classList.remove('question-in')
    void el.offsetWidth // ép trình duyệt tính lại để hoạt ảnh chạy lại từ đầu
    el.classList.add('question-in')
  }, [state.roundIndex, mode])

  // Sai ở PICK_ONE: chỉ đáp án đúng một lúc rồi sang màn.
  useEffect(() => {
    if (state.phase !== 'reveal') return
    const timer = setTimeout(() => setState((s) => endReveal(game, s)), REVEAL_MS)
    return () => clearTimeout(timer)
  }, [state.phase, game])

  useEffect(() => {
    if (state.phase !== 'finished' || props.mode === 'review') return
    setCelebrate(true)
    const timer = setTimeout(() => playOrchardCue('finish'), Math.max(0, finishSoundAt.current - Date.now()))
    props.onFinished?.(state.results)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase])

  const addEffect = useCallback((name: Effect['name'], at: CpfInstance | undefined, key?: string) => {
    if (!at) return
    effectsRef.current.push({ id: effectSeq.current++, name, x: at.x + at.w / 2, y: at.y + at.h / 2,
      radius: Math.max(at.w, at.h) / 2, key, start: performance.now() })
    if (name === 'CONFETTI' && !reducedMotion) setCelebrate(true)
  }, [reducedMotion])

  const updateInstance = (key: string, patch: Partial<CpfInstance>) => {
    instancesRef.current = instancesRef.current.map((i) => (i.key === key ? { ...i, ...patch } : i))
  }

  const resolveRef = (ref: string, subject: CpfInstance) =>
    ref === '$subject' ? subject : instancesRef.current.find((i) => i.entityId === ref)

  const runSimple = (action: CpfSimpleAction, subject: CpfInstance, feedbackAt = 0) => {
    switch (action.type) {
      case 'EFFECT': {
        const target = resolveRef(action.at, subject)
        addEffect(action.name, target, target?.key)
        return
      }
      case 'SOUND': {
        const play = () => {
          if (action.name === 'CORRECT') soundBus.playCorrect()
          else if (action.name === 'GENTLE_WRONG') playOrchardCue('retry')
          else if (action.name === 'POP') soundBus.playPop()
          else soundBus.playSling()
        }
        const wait = feedbackAt - Date.now()
        if (wait <= 0) return play()
        const timer = setTimeout(() => {
          soundTimersRef.current.delete(timer)
          play()
        }, wait)
        soundTimersRef.current.add(timer)
        return
      }
      case 'SCORE':
        setScore((s) => s + action.add)
        return
      case 'REMOVE': {
        const target = resolveRef(action.subject, subject)
        if (target) updateInstance(target.key, { visible: false, locked: true })
        return
      }
      case 'MOVE_TO': {
        const target = resolveRef(action.subject, subject)
        const to = instancesRef.current.find((i) => i.entityId === action.to)
        if (target && to) updateInstance(target.key, { x: to.x + (to.w - target.w) / 2, y: to.y + (to.h - target.h) / 2, locked: true })
        return
      }
      case 'ADVANCE': {
        const next = progressRef.current + 1
        progressRef.current = next
        setProgress(next)
        const car = resolveRef(action.subject, subject)
        const entity = car && entities.get(car.entityId)
        if (car && entity) updateInstance(car.key, { x: progressX(boxOf(car), entity.placement.region, next, game.content.rounds.length) })
        return
      }
    }
  }

  /** Sự kiện của luật xảy ra với vật lựa chọn `subject`: chạy `do` theo thứ tự; CHECK chờ chấm (preview tức thì, play gọi Backend). */
  const runRule = async (rule: CpfRule, subject: CpfInstance, zoneId?: string) => {
    const roundNow = currentRound(game, stateRef.current)
    if (!roundNow || stateRef.current.phase !== 'playing' || busyRef.current) return
    // Tiếng vật thật đi trước, kể cả khi trẻ chọn sai; tiếng đúng/sai của luật phát sau một nhịp tính từ lúc tiếng vật bắt đầu
    // (ở mode play, thời gian chờ Backend chấm đã tính vào nhịp đó).
    const woodenTarget = subject.assetId === 'object.target'
    if (woodenTarget) playOrchardCue('wood')
    const impactUntil = woodenTarget && rule.on.type === 'COLLIDE' ? Date.now() + IMPACT_MS : 0
    if (impactUntil) addEffect('IMPACT', subject, subject.key)
    const feedbackAt = woodenTarget || playObjectSound(objectSoundUrl(subject.assetId)) ? Date.now() + OBJECT_SOUND_LEAD_MS : 0
    for (const action of rule.do) {
      if (action.type !== 'CHECK') {
        runSimple(action, subject, feedbackAt)
        continue
      }
      if (!subject.choiceId) continue
      const pick: CpfPick = { roundId: roundNow.id, choiceId: subject.choiceId, zoneId }
      busyRef.current = true
      let result: CpfCheckResult
      try {
        result = await grader(pick)
        const hold = impactUntil - Date.now()
        if (hold > 0) await new Promise<void>((resolve) => setTimeout(resolve, hold))
        if (!activeRef.current) return
      } catch {
        // Không chấm được (mất mạng...): trả vật về chỗ, cho trẻ thử lại; không tính là sai.
        updateInstance(subject.key, { x: subject.homeX, y: subject.homeY })
        return
      } finally {
        busyRef.current = false
      }
      const next = applyCheck(game, stateRef.current, pick, result)
      const followUps = result.isCorrect ? action.onCorrect : action.onWrong
      for (const followUp of followUps) runSimple(followUp, subject, feedbackAt)
      if (next.phase === 'finished') {
        const hasSound = rule.do.some((step) => step.type === 'SOUND') || followUps.some((step) => step.type === 'SOUND')
        finishSoundAt.current = Math.max(feedbackAt, Date.now()) + (hasSound ? FINISH_AFTER_FEEDBACK_MS : 0)
      }
      afterCheck(roundNow.task, subject, zoneId, result.isCorrect)
      stateRef.current = next
      setState(next)
    }
    setFrame((f) => f + 1)
  }

  /** Phần runtime tự làm sau khi chấm (docs mục 3.7), ngoài các hành động luật khai báo. */
  const afterCheck = (task: string, subject: CpfInstance, zoneId: string | undefined, correct: boolean) => {
    if (task === 'SORT') {
      const zone = instancesRef.current.find((i) => i.zoneId === zoneId)
      if (correct && zone) updateInstance(subject.key, { x: zone.x + (zone.w - subject.w) / 2, y: zone.y + 8, locked: true })
      else updateInstance(subject.key, { x: subject.homeX, y: subject.homeY })
      return
    }
    if (correct && task === 'PICK_ALL') updateInstance(subject.key, { locked: true })
  }

  // ---- vòng lặp chuyển động, va chạm ----
  // Vòng lặp không dựng lại mỗi lần render: gọi bản detectCollisions mới nhất (grader/game hiện tại) qua ref.
  const collideRef = useRef<(dt: number) => void>(() => {})
  useEffect(() => {
    if (mode === 'review') return
    let frameId = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (stateRef.current.phase === 'playing') {
        instancesRef.current = stepMotion(instancesRef.current, entities, dt, now / 1000, dragRef.current?.key)
        collideRef.current(dt)
      }
      effectsRef.current = effectsRef.current.filter((e) => now - e.start < (e.name === 'IMPACT' ? IMPACT_MS : EFFECT_MS))
      setFrame((f) => (f + 1) % 1_000_000)
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, entities])

  const detectCollisions = (dt: number) => {
    if (busyRef.current) return
    if (walkerId) {
      const walker = instancesRef.current.find((i) => i.entityId === walkerId)
      if (walker) {
        const step = stepWalker(walker, instancesRef.current, walkRef.current, dt)
        walkRef.current = step.goal
        updateInstance(walker.key, { x: step.walker.x, y: step.walker.y })
        const hit = step.hit
        if (hit) {
          for (const rule of game.rules) {
            if (rule.on.type === 'COLLIDE' && [rule.on.a, rule.on.b].includes(walkerId) && [rule.on.a, rule.on.b].includes(hit.entityId)) {
              void runRule(rule, hit)
            }
          }
        }
      }
    }
    game.rules.forEach((rule, ruleIndex) => {
      if (rule.on.type !== 'COLLIDE') return
      const { a, b } = rule.on
      const controllerId = entities.get(a)?.control ? a : b
      const targetId = controllerId === a ? b : a
      const controller = entities.get(controllerId)
      if (controller?.control === 'DRAG_X') {
        const mover = instancesRef.current.find((i) => i.entityId === controllerId)
        const hit = mover && touching(instancesRef.current, targetId, boxOf(mover))[0]
        if (hit) {
          // Vật đã chạm được xử lý một lần; nếu luật không bỏ nó thì cho rơi lại từ trên.
          updateInstance(hit.key, { y: CPF_HUD_HEIGHT - hit.h })
          void runRule(rule, hit)
        }
      }
      const shot = shotRef.current
      if (controller?.control === 'AIM_SHOOT' && shot && shot.ruleIndex === ruleIndex) {
        // Bước nhỏ (≤ 12px, như traceShot) để khung hình chậm không làm viên bắn nhảy qua bia mà đường ngắm báo trúng.
        const steps = Math.max(1, Math.ceil((Math.hypot(shot.vx, shot.vy) * dt) / 12))
        for (let k = 0; k < steps && shotRef.current; k++) {
          shot.x += (shot.vx * dt) / steps
          shot.y += (shot.vy * dt) / steps
          const hit = touching(instancesRef.current, targetId, { x: shot.x - 12, y: shot.y - 12, w: 24, h: 24 })[0]
          if (hit) {
            shotRef.current = null
            void runRule(rule, hit)
          } else if (shot.x < 0 || shot.x > CPF_STAGE_WIDTH || shot.y < 0 || shot.y > CPF_STAGE_HEIGHT) {
            shotRef.current = null
          }
        }
      }
    })
  }

  collideRef.current = detectCollisions

  // ---- thao tác ----
  const pointer = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = e.target.getStage()
    const p = stage?.getPointerPosition()
    if (!stage || !p) return null
    return fitted
      ? stage.getAbsoluteTransform().copy().invert().point(p)
      : { x: p.x / stage.scaleX(), y: p.y / stage.scaleY() }
  }

  const onDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const p = pointer(e)
    if (!p) return
    // Nghe lại câu hỏi lúc nào cũng được, kể cả khi đang khóa (review, đang chỉ đáp án).
    if (!fitted && p.x <= HUD_AUDIO.x + HUD_AUDIO.size && p.y <= HUD_AUDIO.y + HUD_AUDIO.size && round) {
      speak(round.prompt)
      return
    }
    const b = CPF_MUSIC_BUTTON
    if (!fitted && music.available && p.x >= b.x && p.x <= b.x + b.size && p.y >= b.y && p.y <= b.y + b.size) {
      music.toggle()
      return
    }
    // Chạm vào dải HUD không tính là chọn vật đang khuất sau nó.
    if (locked || busyRef.current || p.y < CPF_HUD_HEIGHT) return
    const interactive = fitted
      ? instancesRef.current.filter((item) => item.choiceId || entities.get(item.entityId)?.control || tapTargets.has(item.entityId))
      : instancesRef.current
    const minSize = fitted ? 64 / (e.target.getStage()?.scaleX() || 1) : undefined
    // Nhãn chữ treo dưới vật (LabelBadge): chạm vào phần nhãn thò ra ngoài vẫn là chạm vào vật.
    const inst = instanceAt(interactive, p.x, p.y, minSize)
      ?? instanceAt(interactive.filter((item) => (item.label?.length ?? 0) > 3), p.x, p.y - LABEL_OVERHANG, minSize)
    const control = inst && entities.get(inst.entityId)?.control
    // TAP_MOVE: chạm vào đâu thì nhân vật chạy tới đó; chạm vào vật lựa chọn thì nhân vật đuổi theo và chỉ chấm vật đó.
    if (walkerId && control !== 'DRAG_X' && control !== 'DRAG_FREE' && control !== 'AIM_SHOOT') {
      walkRef.current = { x: p.x, y: p.y, targetKey: inst?.choiceId ? inst.key : undefined }
      return
    }
    if (!inst) return
    if (control === 'DRAG_X' || control === 'DRAG_FREE') {
      dragRef.current = { key: inst.key, dx: p.x - inst.x, dy: p.y - inst.y }
      return
    }
    if (control === 'AIM_SHOOT') {
      setAim({ from: { x: inst.x + inst.w / 2, y: inst.y + inst.h / 2 }, to: p })
      return
    }
    const rule = game.rules.find((r) => r.on.type === 'TAP' && r.on.target === inst.entityId)
    if (rule) void runRule(rule, inst)
  }

  const onMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const p = pointer(e)
    if (!p) return
    if (aim) setAim({ ...aim, to: p })
    const drag = dragRef.current
    if (!drag) return
    const inst = instancesRef.current.find((i) => i.key === drag.key)
    if (!inst) return
    if (entities.get(inst.entityId)?.control === 'DRAG_X') updateInstance(inst.key, { x: clampX(p.x - drag.dx, inst.w) })
    else updateInstance(inst.key, { x: p.x - drag.dx, y: p.y - drag.dy })
  }

  const onUp = () => {
    if (aim) {
      const pullX = aim.from.x - aim.to.x
      const pullY = aim.from.y - aim.to.y
      const length = Math.hypot(pullX, pullY)
      if (length >= MIN_PULL && aimRule) {
        shotRef.current = { ruleIndex: aimRule.index, x: aim.from.x, y: aim.from.y, vx: (pullX / length) * SHOT_SPEED, vy: (pullY / length) * SHOT_SPEED }
        lastShotRef.current = { dir: { x: pullX, y: pullY }, at: performance.now() }
        soundBus.playSling()
      }
      setAim(null)
    }
    const drag = dragRef.current
    dragRef.current = null
    if (!drag) return
    const inst = instancesRef.current.find((i) => i.key === drag.key)
    if (!inst || entities.get(inst.entityId)?.control !== 'DRAG_FREE') return
    const rule = game.rules.find((r) => r.on.type === 'DROP' && r.on.item === inst.entityId)
    // Thả gần ô (chưa trúng hẳn) vẫn được hút vào ô gần nhất; đúng ô mà bóng mờ đang chỉ.
    const zone = rule && rule.on.type === 'DROP' ? snapZone(instancesRef.current, rule.on.zone, inst) : undefined
    if (rule && zone) void runRule(rule, inst, zone.zoneId)
    else updateInstance(inst.key, { x: inst.homeX, y: inst.homeY })
  }

  const cancelGesture = useCallback(() => {
    setAim(null)
    const drag = dragRef.current
    dragRef.current = null
    const instance = instancesRef.current.find((item) => item.key === drag?.key)
    if (instance && entities.get(instance.entityId)?.control === 'DRAG_FREE') {
      instancesRef.current = instancesRef.current.map((item) => item.key === instance.key
        ? { ...item, x: item.homeX, y: item.homeY } : item)
      setFrame((frame) => frame + 1)
    }
  }, [entities])

  useEffect(() => {
    const orientation = window.matchMedia?.('(orientation: portrait)')
    orientation?.addEventListener?.('change', cancelGesture)
    return () => orientation?.removeEventListener?.('change', cancelGesture)
  }, [cancelGesture])

  // ---- vẽ ----
  const reviewGlow = useMemo(() => {
    if (props.mode !== 'review') return [] as string[]
    const answer = props.game.answerKey.rounds[reviewRound]
    return answer && 'correctChoiceIds' in answer ? answer.correctChoiceIds : []
  }, [props, reviewRound])
  const glow = new Set([...state.glowChoiceIds, ...reviewGlow])
  const now = typeof performance === 'undefined' ? 0 : performance.now()

  // Hỗ trợ điều khiển: đường bay dự đoán khi đang kéo ná, bóng mờ ở ô sẽ hút vật đang kéo.
  const pull = aim ? { x: aim.from.x - aim.to.x, y: aim.from.y - aim.to.y } : null
  const trajectory =
    aim && pull && aimRule && Math.hypot(pull.x, pull.y) >= MIN_PULL ? { from: aim.from, ...traceShot(instancesRef.current, aimRule.targetId, aim.from, pull) } : null
  const dragged = dragRef.current ? instancesRef.current.find((i) => i.key === dragRef.current?.key) : undefined
  // Vật tiến về đích không có đường đua thì trông như tự bay ngang màn hình.
  const tracks = instancesRef.current.filter((inst) => inst.visible && entities.get(inst.entityId)?.role === 'PROGRESS')
  const dropRule = dragged && game.rules.find((r) => r.on.type === 'DROP' && r.on.item === dragged.entityId)
  const ghostZone = dragged && dropRule && dropRule.on.type === 'DROP' ? snapZone(instancesRef.current, dropRule.on.zone, dragged) : undefined

  const restart = () => {
    lastShotRef.current = null
    clearQueuedSounds(soundTimersRef.current)
    finishSoundAt.current = 0
    setState(initialState())
    setScore(0)
    setProgress(0)
    progressRef.current = 0
    setCelebrate(false)
    instancesRef.current = buildInstances(game, 0, 0)
  }

  return (
    <div className={fitted ? 'cpf-landscape-renderer relative' : 'relative'}
      style={{ '--cpf-board': frame.board, '--cpf-rim': frame.rim } as CSSProperties}>
      {fitted ? (
        <header className="cpf-landscape-hud">
          <div className="cpf-landscape-caption">
            <p>{caption}</p>
            <small>Màn {roundLabel} · {score} điểm</small>
          </div>
          {round && <button type="button" onClick={() => speak(round.prompt)}>Đọc lại</button>}
          {music.available && <button type="button" aria-pressed={music.on} onClick={music.toggle}>Nhạc nền</button>}
          {state.phase === 'finished' ? <button type="button" onClick={restart}>Chơi lại</button> : null}
          {viewportControls}
        </header>
      ) : null}
      {/* Chỉ khung Stage trượt: hoạt ảnh giữ transform nên phần tử fixed bên trong (pháo giấy) sẽ bị nhốt trong khung. */}
      <div ref={sceneRef} data-testid="cpf-scene" className={fitted ? 'cpf-landscape-scene' : undefined}>
      <ResponsiveStage width={CPF_STAGE_WIDTH} height={CPF_STAGE_HEIGHT} fitHeight={fitted} topInset={fitted ? CPF_HUD_HEIGHT : 0}>
        <Layer onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp} onPointerCancel={cancelGesture}>
          <Background assetId={game.world.backgroundId} />
          {tracks.map((inst) => {
            const area = regionBox(entities.get(inst.entityId)!.placement.region)
            const y = inst.homeY + inst.h
            return (
              <Group key={`track-${inst.key}`} listening={false}>
                <Line points={[area.x, y, area.x + area.w, y]} stroke={DEFAULT_PALETTE.surface} strokeWidth={14} lineCap="round" />
                <Line points={[area.x, y, area.x + area.w, y]} stroke={DEFAULT_PALETTE.ink} strokeWidth={4} dash={[16, 14]} />
                <Text x={area.x + area.w - 40} y={y - 48} text="🏁" fontSize={40} />
              </Group>
            )
          })}
          {instancesRef.current.map((inst) =>
            inst.visible ? (
              <Sprite
                key={inst.key}
                inst={inst}
                isChoice={Boolean(inst.choiceId || inst.zoneId)}
                glow={(inst.choiceId != null && glow.has(inst.choiceId)) || (inst.zoneId != null && inst.zoneId === state.glowZoneId)}
                done={inst.locked && Boolean(inst.choiceId)}
                wiggle={reducedMotion ? undefined : effectsRef.current.find((e) => (e.name === 'IMPACT' || e.name === 'WIGGLE') && e.key === inst.key)}
                now={now}
                font={font}
                rim={frame.rim}
                mirrored={entities.get(inst.entityId)?.role === 'PROGRESS' && facesLeft(inst.assetId)}
                pose={entities.get(inst.entityId)?.control === 'AIM_SHOOT'
                  ? shooterPose({
                      assetId: inst.assetId,
                      dir: pull && (pull.x || pull.y) ? pull : lastShotRef.current?.dir ?? null,
                      pull: pull ? Math.hypot(pull.x, pull.y) : 0,
                      sinceShotMs: lastShotRef.current && !pull ? now - lastShotRef.current.at : Infinity,
                      now,
                      reducedMotion,
                    })
                  : undefined}
              />
            ) : null,
          )}
          {aim ? <Line name="cpf-pull-line" points={[aim.from.x, aim.from.y, aim.to.x, aim.to.y]}
            stroke={DEFAULT_PALETTE.ink} strokeWidth={5} lineCap="round" listening={false} /> : null}
          {trajectory ? (
            <Line points={[trajectory.from.x, trajectory.from.y, trajectory.end.x, trajectory.end.y]} stroke={DEFAULT_PALETTE.primary} strokeWidth={6}
              dash={[2, 18]} lineCap="round" opacity={0.8} listening={false} />
          ) : null}
          {trajectory?.hit ? (
            <Circle x={trajectory.hit.x + trajectory.hit.w / 2} y={trajectory.hit.y + trajectory.hit.h / 2} radius={Math.max(trajectory.hit.w, trajectory.hit.h) / 2 + 12}
              stroke={DEFAULT_PALETTE.primary} strokeWidth={5} dash={[10, 8]} listening={false} />
          ) : null}
          {ghostZone && dragged ? (
            <Rect x={ghostZone.x + (ghostZone.w - dragged.w) / 2} y={ghostZone.y + (ghostZone.h - dragged.h) / 2} width={dragged.w} height={dragged.h}
              cornerRadius={20} fill={DEFAULT_PALETTE.surface} opacity={0.45} stroke={DEFAULT_PALETTE.primary} strokeWidth={4} dash={[10, 8]} listening={false} />
          ) : null}
          {shotRef.current ? <FlyingArrow shot={shotRef.current} /> : null}
          {effectsRef.current.map((effect) => (
            <EffectShape key={effect.id} effect={effect} now={now} reducedMotion={reducedMotion} />
          ))}
          {!fitted ? <Hud
            prompt={caption}
            roundLabel={roundLabel}
            score={score}
            mascotId={game.world.mascotId}
            font={font}
            musicOn={music.available ? music.on : undefined}
            frame={frame}
          /> : null}
        </Layer>
      </ResponsiveStage>
      </div>
      <ConfettiEffect active={celebrate && !reducedMotion} onComplete={() => setCelebrate(false)} />
      {state.phase === 'finished' && mode !== 'review' && !fitted ? (
        <div className="mt-3 flex justify-center">
          <button type="button" onClick={restart} className="min-h-16 rounded-2xl bg-brand px-8 text-lg font-bold text-white">
            Chơi lại
          </button>
        </div>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {effectsRef.current.some((effect) => effect.name === 'IMPACT') ? 'Đã chạm bia.' : round?.prompt}
      </p>
    </div>
  )
}

function Background({ assetId }: { assetId: string }) {
  const [image] = useImage(assetUrl(assetId) ?? '')
  return image ? (
    <KonvaImage image={image} width={CPF_STAGE_WIDTH} height={CPF_STAGE_HEIGHT} />
  ) : (
    <Rect width={CPF_STAGE_WIDTH} height={CPF_STAGE_HEIGHT} fill={fallbackColor(assetId)} opacity={0.35} />
  )
}

/** Mũi tên đang bay, đầu chỉ theo hướng bay. */
function FlyingArrow({ shot }: { shot: Shot }) {
  const speed = Math.hypot(shot.vx, shot.vy) || 1
  return (
    <Arrow name="cpf-arrow" points={[shot.x - (shot.vx / speed) * 56, shot.y - (shot.vy / speed) * 56, shot.x, shot.y]}
      stroke={DEFAULT_PALETTE.ink} fill={DEFAULT_PALETTE.primary} strokeWidth={7} pointerLength={18} pointerWidth={18} lineCap="round" listening={false} />
  )
}

function Sprite({ inst, isChoice, glow, done, wiggle, now, font, rim, pose, mirrored }: {
  mirrored?: boolean
  pose?: { rotation: number; dx: number; dy: number }
  inst: CpfInstance
  isChoice: boolean
  glow: boolean
  done: boolean
  wiggle?: Effect
  now: number
  font: string
  rim: string
}) {
  const [image] = useImage(assetUrl(inst.assetId) ?? '')
  // Lắc nhẹ khi sai (không rung mạnh, docs mục 3.6).
  const offset = wiggle ? gentleWiggle((now - wiggle.start) / 1000, (wiggle.name === 'IMPACT' ? IMPACT_MS : EFFECT_MS) / 1000, 6) : 0
  return (
    <Group x={inst.x + offset} y={inst.y} opacity={done ? 0.45 : 1}>
      {glow ? <Rect x={-10} y={-10} width={inst.w + 20} height={inst.h + 20} cornerRadius={24} stroke={DEFAULT_PALETTE.dotYellow} strokeWidth={8} /> : null}
      {image ? (
        <KonvaImage image={image} width={inst.w} height={inst.h}
          {...(pose ? { x: inst.w / 2 + pose.dx, y: inst.h / 2 + pose.dy, offsetX: inst.w / 2, offsetY: inst.h / 2, rotation: pose.rotation } : mirrored ? { scaleX: -1, offsetX: inst.w } : {})} />
      ) : (
        <Rect width={inst.w} height={inst.h} cornerRadius={20} fill={fallbackColor(inst.assetId)} stroke={DEFAULT_PALETTE.ink} strokeWidth={3} />
      )}
      {isChoice && inst.label ? <LabelBadge label={inst.label} itemY={inst.y} itemWidth={inst.w} itemHeight={inst.h} font={font} rim={rim} /> : null}
    </Group>
  )
}

/** Nhãn lựa chọn trên nền trắng viền đậm: đọc rõ trên mọi màu hình (chạy thật, chữ trắng trên táo đỏ khó đọc). */
function LabelBadge({ label, itemY, itemWidth, itemHeight, font, rim }: { label: string; itemY: number; itemWidth: number; itemHeight: number; font: string; rim: string }) {
  const short = label.length <= 3
  const fontSize = label.length > 6 ? 26 : 36
  // Ước lượng bề rộng chữ (~0,62 cỡ chữ mỗi ký tự, chữ đậm): ô 64 cố định cắt mất "bàn" thành "b…" khi chạy thật.
  const width = Math.max(short ? 64 : itemWidth + 40, Math.ceil(label.length * fontSize * 0.62) + 28)
  const height = short ? 56 : 48
  return (
    // Nhãn ngắn (số) nằm giữa vật như biển số; nhãn chữ treo ở mép dưới để không che hình.
    <Group x={(itemWidth - width) / 2} y={short ? (itemHeight - height) / 2 : Math.min(itemHeight - LABEL_OVERHANG, CPF_STAGE_HEIGHT - 3 - itemY - height)} listening={false}>
      <Rect width={width} height={height} cornerRadius={height / 2} fill={DEFAULT_PALETTE.surface} opacity={0.95}
        stroke={rim} strokeWidth={5} />
      <Text text={label} width={width} height={height} align="center" verticalAlign="middle" fontSize={fontSize}
        fontFamily={font} fontStyle="bold" fill={DEFAULT_PALETTE.ink} wrap="none" ellipsis />
    </Group>
  )
}

function EffectShape({ effect, now, reducedMotion }: { effect: Effect; now: number; reducedMotion: boolean }) {
  const t = reducedMotion ? 0 : Math.min(1, Math.max(0, (now - effect.start) / (effect.name === 'IMPACT' ? IMPACT_MS : EFFECT_MS)))
  if (effect.name === 'IMPACT') {
    return <Circle name="cpf-impact-ring" x={effect.x} y={effect.y} radius={effect.radius + 7 + t * 13}
      stroke={DEFAULT_PALETTE.dotYellow} strokeWidth={7} opacity={1 - t * 0.65} listening={false} />
  }
  if (effect.name === 'POP') {
    return <Circle x={effect.x} y={effect.y} radius={30 + t * 70} stroke={DEFAULT_PALETTE.dotPink} strokeWidth={6} opacity={1 - t} listening={false} />
  }
  if (effect.name === 'GLOW') {
    return <Circle x={effect.x} y={effect.y} radius={90} fill={DEFAULT_PALETTE.dotYellow} opacity={0.35 * (1 - t)} listening={false} />
  }
  if (effect.name === 'STARS') {
    return (
      <Group listening={false}>
        {[0, 1, 2, 3, 4].map((i) => {
          const angle = (i / 5) * Math.PI * 2
          return (
            <Star key={i} x={effect.x + Math.cos(angle) * 90 * t} y={effect.y + Math.sin(angle) * 90 * t} numPoints={5}
              innerRadius={8} outerRadius={18} fill={DEFAULT_PALETTE.dotYellow} opacity={1 - t} />
          )
        })}
      </Group>
    )
  }
  return null
}

function Hud({ prompt, roundLabel, score, mascotId, font, musicOn, frame }: {
  prompt: string; roundLabel: string; score: number; mascotId?: string; font: string; musicOn?: boolean; frame: { board: string; rim: string }
}) {
  const [mascot] = useImage(assetUrl(mascotId) ?? '')
  const promptSize = useMemo(
    () => fitPromptFontSize(prompt, (fontSize) =>
      measureWrappedTextHeight({ text: prompt, fontSize, width: CPF_PROMPT_BOX.width, fontStyle: 'bold', fontFamily: font })),
    [prompt, font],
  )
  return (
    <Group>
      {/* Nền HUD đặc: vật STREAM xếp hàng ngay sau HUD không được lộ ra. */}
      <Rect width={CPF_STAGE_WIDTH} height={CPF_HUD_HEIGHT} fill={frame.board} />
      <Rect y={CPF_HUD_HEIGHT - 8} width={CPF_STAGE_WIDTH} height={8} fill={frame.rim} />
      {/* Nút nghe lại câu hỏi, chạm bao nhiêu lần cũng được (vùng chạm ≥ 64px). */}
      <Circle x={HUD_AUDIO.x + HUD_AUDIO.size / 2} y={HUD_AUDIO.y + HUD_AUDIO.size / 2} radius={HUD_AUDIO.size / 2} fill={frame.rim} />
      <Text x={HUD_AUDIO.x} y={HUD_AUDIO.y + 18} width={HUD_AUDIO.size} align="center" text="🔊" fontSize={34} listening={false} />
      <Text x={CPF_PROMPT_BOX.x} y={CPF_PROMPT_BOX.y} width={CPF_PROMPT_BOX.width} height={CPF_PROMPT_BOX.height} text={prompt} fontSize={promptSize} fontFamily={font} fontStyle="bold"
        fill={DEFAULT_PALETTE.ink} verticalAlign="middle" wrap="word" ellipsis listening={false} />
      {/* Nút bật/tắt nhạc nền (vùng chạm 70px); không có nhạc thì không vẽ. */}
      {musicOn === undefined ? null : (
        <>
          <Circle x={CPF_MUSIC_BUTTON.x + CPF_MUSIC_BUTTON.size / 2} y={CPF_MUSIC_BUTTON.y + CPF_MUSIC_BUTTON.size / 2} radius={CPF_MUSIC_BUTTON.size / 2}
            fill={musicOn ? frame.rim : DEFAULT_PALETTE.disabledFill} />
          <Text x={CPF_MUSIC_BUTTON.x} y={CPF_MUSIC_BUTTON.y + 18} width={CPF_MUSIC_BUTTON.size} align="center" text={musicOn ? '🎵' : '🔇'} fontSize={34}
            listening={false} />
        </>
      )}
      <Text x={CPF_STAGE_WIDTH - 300} y={36} width={120} align="right" text={roundLabel} fontSize={30} fontFamily={font} fill={DEFAULT_PALETTE.ink} listening={false} />
      <Text x={CPF_STAGE_WIDTH - 170} y={36} width={80} text={`⭐ ${score}`} fontSize={30} fontFamily={font} fill={DEFAULT_PALETTE.ink} listening={false} />
      {mascot ? <KonvaImage image={mascot} x={CPF_STAGE_WIDTH - 90} y={10} width={80} height={80} listening={false} /> : null}
    </Group>
  )
}
