import { viText } from '../../constants/viText'
import { KNOWN_ASSET_IDS, assetUrl, musicIdFor } from '../../games/cpf/cpfAssets'
import type { PresentationMusic } from '../../types/game-dsl.types'
import MusicPicker from './MusicPicker'
import type { CpfEntity, CpfGame, CpfSpeed } from '../../types/cpf-game.types'
import Button from '../Button'
import FormField from '../ui/FormField'
import { inputClass } from '../ui/formStyles'
import CpfAssetPicker from './CpfAssetPicker'
import { addChoice, correctIds, MAX_CHOICES, MIN_CHOICES, removeChoice, setZone, toggleCorrect, updateRound, zoneOf } from './cpfDraft'

const BACKGROUNDS = KNOWN_ASSET_IDS.filter((id) => id.startsWith('bg.'))
const MASCOTS = KNOWN_ASSET_IDS.filter((id) => id.startsWith('mascot.'))
const OBJECTS = KNOWN_ASSET_IDS.filter((id) => !/^(bg|mascot|music)\./.test(id))

type Motion = NonNullable<CpfEntity['motion']>
const MOTIONS: [Motion['type'], string][] = [
  ['STATIC', 'Đứng yên'], ['BOB', 'Nhấp nhô'], ['FALL', 'Rơi xuống'], ['FLOAT_UP', 'Bay lên'], ['SWAY_UP', 'Bay lên, lắc ngang'],
  ['PATROL_X', 'Đi qua đi lại'], ['CROSS', 'Chạy ngang màn'], ['ORBIT', 'Bay vòng tại chỗ'],
]
const SPEEDS: [CpfSpeed, string][] = [['SLOW', 'Chậm'], ['MEDIUM', 'Vừa'], ['FAST', 'Nhanh']]
const TASK_LABEL = { PICK_ONE: 'Chọn một đáp án đúng', PICK_ALL: 'Tìm hết đáp án đúng', SORT: 'Xếp vào đúng nhóm' } as const

// Chỉ cho chọn chuyển động mà luật kiểm của CPF nhận (docs/cpf-game-v2.0.0.md mục 4.2) với cách điều khiển của game.
function motionLimits(game: CpfGame, entity: CpfEntity) {
  if (entity.bindTo !== 'choices') return { motions: MOTIONS, noFast: false }
  const controller = game.entities.find((e) => e.control && e.control !== 'DRAG_FREE')
  const only = (types: Motion['type'][]) => MOTIONS.filter(([value]) => types.includes(value))
  const motions =
    controller?.control === 'DRAG_X'
      ? only(controller.placement.region === 'TOP' ? ['FLOAT_UP', 'SWAY_UP'] : ['FALL'])
      : controller?.control === 'TAP_MOVE'
        ? MOTIONS.filter(([value]) => !['FALL', 'FLOAT_UP', 'SWAY_UP'].includes(value))
        : MOTIONS
  return { motions, noFast: controller?.control === 'AIM_SHOOT' }
}

function entityName(entity: CpfEntity) {
  if (entity.bindTo === 'choices') return 'Vật để bé chọn'
  if (entity.bindTo === 'zones') return 'Ô nhóm'
  if (entity.control === 'TAP_MOVE') return 'Nhân vật'
  if (entity.control) return 'Vật bé điều khiển'
  return entity.role === 'PROGRESS' ? 'Vật tiến về đích' : 'Vật trang trí'
}

type ChangeGame = (next: CpfGame) => void

/** Thẻ sửa một câu (màn) của trò chơi tự do, cùng khung với QuestionEditor của 10 loại game. */
export function CpfRoundForm({ game, index, onChange }: { game: CpfGame; index: number; onChange: ChangeGame }) {
  const round = game.content.rounds[index]
  const answer = game.answerKey.rounds[index]
  const correct = correctIds(answer)
  const setChoice = (choiceId: string, patch: { label?: string; assetId?: string }) =>
    onChange(updateRound(game, index, { ...round, choices: round.choices.map((c) => (c.id === choiceId ? { ...c, ...patch } : c)) }))

  return (
    <section aria-labelledby="question-editor-title" className="space-y-4 rounded-2xl border-2 border-ink/10 bg-white p-4 sm:p-6">
      <h2 id="question-editor-title" className="text-lg font-extrabold">{viText.editor.form.heading} {index + 1}</h2>
        <p className="text-sm font-bold text-ink-soft">{TASK_LABEL[round.task]}</p>
        <FormField id="cpf-prompt" label="Câu hỏi">
          <input id="cpf-prompt" className={inputClass()} value={round.prompt} maxLength={120}
            onChange={(event) => onChange(updateRound(game, index, { ...round, prompt: event.target.value }))} />
        </FormField>

        {round.zones ? (
          <fieldset className="min-w-0 space-y-2">
            <legend className="font-bold">Tên nhóm</legend>
            {round.zones.map((zone, i) => (
              <input key={zone.id} aria-label={`Nhóm ${i + 1}`} className={inputClass()} value={zone.label} maxLength={30}
                onChange={(event) => onChange(updateRound(game, index, {
                  ...round, zones: round.zones!.map((z) => (z.id === zone.id ? { ...z, label: event.target.value } : z)),
                }))} />
            ))}
          </fieldset>
        ) : null}

        <fieldset className="min-w-0 space-y-3">
          <legend className="font-bold">{round.task === 'SORT' ? 'Đáp án và nhóm đúng' : 'Đáp án (đánh dấu đáp án đúng)'}</legend>
          {round.choices.map((choice, i) => (
            <div key={choice.id} className="space-y-1">
              <div className="flex items-center gap-2">
                {round.task === 'SORT' ? null : (
                  <input type={round.task === 'PICK_ONE' ? 'radio' : 'checkbox'} name={`cpf-correct-${round.id}`} className="h-6 w-6 shrink-0"
                    aria-label={`Đáp án ${i + 1} đúng`} checked={correct.includes(choice.id)}
                    onChange={() => onChange(toggleCorrect(game, index, choice.id))} />
                )}
                <input aria-label={`Đáp án ${i + 1}`} className={`${inputClass()} min-w-0`} value={choice.label} maxLength={30}
                  onChange={(event) => setChoice(choice.id, { label: event.target.value })} />
                {round.zones ? (
                  <select aria-label={`Nhóm của đáp án ${i + 1}`} className={`${inputClass()} min-w-0`} value={zoneOf(answer, choice.id) ?? ''}
                    onChange={(event) => onChange(setZone(game, index, choice.id, event.target.value))}>
                    {round.zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.label}</option>)}
                  </select>
                ) : null}
                <Button type="button" variant="secondary" aria-label={`Xóa đáp án ${i + 1}`} disabled={round.choices.length <= MIN_CHOICES}
                  onClick={() => onChange(removeChoice(game, index, choice.id))}>
                  Xóa
                </Button>
              </div>
              <CpfAssetPicker label={`Hình đáp án ${i + 1}`} value={choice.assetId} ids={OBJECTS} empty="Theo hình chung"
                onChange={(assetId) => setChoice(choice.id, { assetId })} />
            </div>
          ))}
          <Button type="button" variant="secondary" disabled={round.choices.length >= MAX_CHOICES}
            onClick={() => onChange(addChoice(game, index))}>
            + Thêm đáp án
          </Button>
        </fieldset>
    </section>
  )
}

/** Khung "Thông tin trò chơi": phần chung của cả game. Luật chơi (`rules`) không sửa tay, nhờ trợ lý AI. */
export function CpfGameSettings({ id, game, onChange }: { id: string; game: CpfGame; onChange: ChangeGame }) {
  const world = (patch: Partial<CpfGame['world']>) => onChange({ ...game, world: { ...game.world, ...patch } })
  const entity = (entityId: string, patch: Partial<CpfEntity>) =>
    onChange({ ...game, entities: game.entities.map((e) => (e.id === entityId ? { ...e, ...patch } : e)) })
  const preschool = game.metadata.gradeLevel === 'KINDERGARTEN'
  // Hai vật cùng vai thì đánh số để phân biệt được.
  const labels = game.entities.map((item, i) => {
    const name = entityName(item)
    if (game.entities.filter((e) => entityName(e) === name).length === 1) return name
    return `${name} ${game.entities.slice(0, i + 1).filter((e) => entityName(e) === name).length}`
  })

  return (
    <section id={id} aria-labelledby="game-info-title" className="space-y-4 rounded-card bg-surface p-5 shadow-card sm:p-6">
      <h2 id="game-info-title" className="text-lg font-extrabold">Thông tin trò chơi</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <FormField id="game-topic" label="Chủ đề">
          <input id="game-topic" className={inputClass()} value={game.metadata.topic} maxLength={200}
            onChange={(event) => onChange({ ...game, metadata: { ...game.metadata, topic: event.target.value } })} />
        </FormField>
        <FormField id="cpf-instruction" label="Lời dặn bé">
          <input id="cpf-instruction" className={inputClass()} value={game.content.instruction} maxLength={120}
            onChange={(event) => onChange({ ...game, content: { ...game.content, instruction: event.target.value } })} />
        </FormField>
      </div>
      <div className="grid items-start gap-3 md:grid-cols-2">
          <CpfAssetPicker label="Hình nền" value={game.world.backgroundId} ids={BACKGROUNDS}
            onChange={(id) => id && world({ backgroundId: id })} />
          <CpfAssetPicker label="Linh vật" value={game.world.mascotId} ids={MASCOTS} empty="Không có"
            onChange={(mascotId) => world({ mascotId })} />
          {game.entities.map((item, i) => {
            const { motions, noFast } = motionLimits(game, item)
            const speeds = preschool || noFast ? SPEEDS.filter(([value]) => value !== 'FAST') : SPEEDS
            return (
            <div key={item.id} className="space-y-2">
              <CpfAssetPicker label={labels[i]} value={item.assetId} ids={OBJECTS}
                onChange={(assetId) => assetId && entity(item.id, { assetId })} />
              {item.control ? null : (
                <div className="grid gap-2 sm:grid-cols-2">
                  <select aria-label={`Chuyển động: ${labels[i]}`} className={inputClass()} value={item.motion?.type ?? 'STATIC'}
                    onChange={(event) => {
                      const type = event.target.value as Motion['type']
                      // ORBIT, CROSS chỉ cho xuất hiện cùng lúc (luật kiểm của CPF).
                      const spawn = type === 'ORBIT' || type === 'CROSS' ? undefined : item.motion?.spawn
                      entity(item.id, { motion: { ...item.motion, type, spawn } })
                    }}>
                    {motions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <select aria-label={`Tốc độ: ${labels[i]}`} className={inputClass()} value={item.motion?.speed ?? 'MEDIUM'}
                    disabled={!item.motion || item.motion.type === 'STATIC'}
                    onChange={(event) => entity(item.id, { motion: { ...item.motion!, speed: event.target.value as CpfSpeed } })}>
                    {speeds.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
              )}
            </div>
            )
          })}
      </div>
      {/* CPF lưu "không nhạc" là music.none vì musicId phải có dạng music.* và nằm trong danh mục. */}
      <MusicPicker autoUrl={assetUrl(musicIdFor({ backgroundId: game.world.backgroundId })) ?? ''}
        music={game.world.musicId === 'music.none' ? 'none' : game.world.musicId as PresentationMusic | undefined}
        onChange={(music) => world({ musicId: music === 'none' ? 'music.none' : music })} />
    </section>
  )
}
