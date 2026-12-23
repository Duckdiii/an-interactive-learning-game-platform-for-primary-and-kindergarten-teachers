import type { TextChoice } from '../../types/game-dsl.types'
import { schoolbagQuizScene } from '../../utils/schoolbag'
import CompactOptionImage from '../audio-visual-match/CompactOptionImage'
import { countGridShape } from '../common/mediaLayout'
import { colorWordOf, isLargeGlyph, quantityPicture, singlePicture } from '../common/optionVisual'
import { COLOR_WORD_FILLS } from '../common/palette'

interface Props {
  prompt: string
  illustration?: string
  illustrationCount: number
  options: TextChoice[]
  chosenId: string | null
  correctId: string | null
  reveal: boolean
  verdict: boolean | null
  locked: boolean
  autoPictures: boolean
  onListen?: () => void
  onSelect: (optionId: string) => void
}

export default function CompactQuiz({
  prompt, illustration, illustrationCount, options, chosenId, correctId, reveal, verdict, locked, autoPictures, onListen, onSelect,
}: Props) {
  const appleBasket = illustrationCount > 1 && /(?:^|\/)apple\.svg(?:[?#].*)?$/i.test(illustration ?? '') && /(?<!\p{L})giỏ(?!\p{L})/iu.test(prompt)
  const denseText = prompt.length > 100 || options.some((option) => option.text.length > 48)
  const schoolbag = illustration === schoolbagQuizScene
  // Giỏ táo giữ lưới gần vuông cho vừa hình giỏ; còn lại xếp hàng 5 để trẻ đếm theo hàng.
  const grid = appleBasket ? { columns: Math.ceil(Math.sqrt(illustrationCount)), rows: Math.ceil(Math.sqrt(illustrationCount)) } : countGridShape(illustrationCount)

  return (
    <section data-game-landscape="quiz" className={`mx-auto grid h-full min-h-0 w-full max-w-5xl items-stretch gap-3 px-1 py-1
      ${schoolbag ? 'schoolbag-quiz' : ''}
      ${!illustration ? 'grid-cols-1' : denseText ? 'grid-cols-[minmax(0,0.44fr)_minmax(0,1.56fr)]' : 'grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]'}
      ${denseText ? 'grid-rows-[auto_minmax(0,1fr)] gap-1.5' : ''}`}>
      {illustration && (
        <div className={`landscape-quiz-illustration grid min-h-0 min-w-0 place-items-center rounded-3xl
          ${denseText ? 'col-start-1 row-start-2 overflow-hidden' : ''}
          ${verdict === true ? 'landscape-pop' : ''}`}>
          {appleBasket && illustrationCount === 3 ? (
            <img className={`w-[min(94%,17rem)] object-contain drop-shadow-lg ${denseText ? 'max-h-[35dvh]' : 'max-h-[min(49dvh,14rem)]'}`}
              src="/assets/themes/farm/counting-basket-three.svg" alt="" draggable={false} />
          ) : <div
            aria-hidden="true"
            data-count-grid={appleBasket ? undefined : ''}
            className={`relative isolate grid max-h-full max-w-full place-items-center gap-1 p-2 ${appleBasket ? 'mb-5 px-3 pt-5' : ''}`}
            // Mỗi ô tối đa 8rem để vật đếm đủ lớn; nhiều hình thì rộng theo số cột nhưng không vượt khung chứa.
            style={{ gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`, width: illustrationCount > 1 ? `min(100%, ${grid.columns * 8}rem)` : undefined, '--count-cols': grid.columns, '--count-rows': grid.rows } as React.CSSProperties}
          >
            {appleBasket && <span className="landscape-basket-handle pointer-events-none absolute inset-x-3 inset-y-0 -z-10 rounded-t-full" />}
            {Array.from({ length: illustrationCount }, (_, index) => (
              <img
                key={index}
                src={illustration}
                alt=""
                draggable={false}
                className={`w-full min-w-0 object-contain drop-shadow-md
                  ${illustrationCount === 1 ? 'max-h-[min(39dvh,10rem)]' : 'max-h-[min(8rem,calc(22dvh/var(--count-rows)))]'}`}
              />
            ))}
            {appleBasket && <span className="landscape-basket-base pointer-events-none absolute inset-x-0 -bottom-6 h-7 rounded-[8%_8%_26%_26%] shadow-md" />}
          </div>}
        </div>
      )}
      <div className={denseText ? 'contents' : 'grid min-h-0 min-w-0 content-center gap-3'}>
        <div className={`landscape-paper flex min-w-0 items-center justify-between gap-2 rounded-2xl px-3
          ${denseText ? 'col-span-full row-start-1 py-1' : 'py-2'}`}>
          <p className={`min-w-0 font-extrabold leading-[1.24] [overflow-wrap:anywhere]
            ${denseText ? 'text-[clamp(15px,4.6dvh,19px)]' : 'text-[clamp(1.25rem,5.9dvh,2rem)]'}`}>{prompt}</p>
          {onListen && <button type="button" className="landscape-tile min-h-11 shrink-0 px-2 text-sm font-bold" onClick={onListen} aria-label="Nghe lại câu hỏi"><span aria-hidden="true">🔊</span> Nghe lại</button>}
        </div>
        <div
          className={`landscape-quiz-options grid min-h-0 items-stretch ${denseText ? 'row-start-2 gap-1.5' : 'gap-2'}`}
          style={{ gridTemplateColumns: `repeat(${denseText ? Math.min(options.length, 2) : options.length}, minmax(0, 1fr))` }}
        >
          {options.map((option) => {
            const correct = reveal && (option.id === correctId || (verdict === true && option.id === chosenId))
            const wrong = reveal && verdict === false && option.id === chosenId
            const color = colorWordOf(option.text)
            const explicitImage = 'imageUrl' in option && typeof option.imageUrl === 'string' ? option.imageUrl : undefined
            const quantity = autoPictures && !explicitImage ? quantityPicture(option.text) : null
            const src = explicitImage || (autoPictures ? quantity?.imageUrl ?? singlePicture(option.text) : null)
            return (
              <button
                key={option.id}
                type="button"
                disabled={locked}
                data-correct={correct ? 'yes' : 'no'}
                data-answer-state={correct ? 'correct' : wrong ? 'wrong' : chosenId === option.id ? 'selected' : 'ready'}
                aria-pressed={chosenId === option.id}
                className={`landscape-tile relative flex min-w-0 flex-col items-center justify-center gap-1
                  ${denseText ? 'min-h-[64px] px-[21px] py-0.5' : 'min-h-[clamp(4rem,23dvh,7.25rem)] px-1 pt-5 pb-2'}
                  ${correct ? 'landscape-correct landscape-pop' : wrong ? 'landscape-wrong landscape-shake' : ''}`}
                onClick={() => onSelect(option.id)}
              >
                {(correct || wrong) && (
                  <span aria-hidden="true" className="orchard-material-mark">{correct ? '✓' : '×'}</span>
                )}
                {src && (
                  <span aria-hidden="true" className="flex max-w-full flex-wrap justify-center gap-0.5">
                    {Array.from({ length: quantity?.count ?? 1 }, (_, index) => (
                      <CompactOptionImage key={index} src={src} label="" className={quantity ? 'size-[clamp(0.7rem,2.5dvh,1.25rem)] object-contain' : 'h-[min(13dvh,3.25rem)] w-full object-contain'} />
                    ))}
                  </span>
                )}
                {!src && color && <span aria-hidden="true" className="h-4 w-8 rounded-full border border-black/30" style={{ backgroundColor: COLOR_WORD_FILLS[color] }} />}
                <span className={`block max-w-full leading-[1.16] [overflow-wrap:anywhere]
                  ${isLargeGlyph(option.text) ? 'text-[clamp(1.5rem,8dvh,3.25rem)] font-black tabular-nums' : denseText ? 'text-[clamp(14px,4dvh,17px)] font-bold' : 'text-base font-extrabold'}`}>{option.text}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
