import { useState } from 'react'
import { ASSET_CATALOG } from '../../../utils/assetResolver'
import Button from '../../Button'
import Dialog from '../../ui/Dialog'

const marketAssets = ASSET_CATALOG.filter((asset) => asset.url.startsWith('/assets/custom/market-v1/'))
const marketScene = 'custom-scene-market-produce-stall'
const marketBasket = 'custom-food-market-tomato-tray-three'

interface MarketAssetPickerProps {
  scope: 'illustration' | 'scene' | 'item'
  value?: string
  onSelect: (url: string) => void
  label?: string
  id?: string
}

export default function MarketAssetPicker({ scope, value, onSelect, label, id }: MarketAssetPickerProps) {
  const [open, setOpen] = useState(false)
  const assets = marketAssets.filter(({ id }) => {
    if (scope === 'scene') return id === marketScene
    return scope === 'illustration' || (id !== marketScene && id !== marketBasket)
  })

  return (
    <>
      <Button id={id} type="button" variant="secondary" aria-label={label} onClick={() => setOpen(true)}>
        Chọn hình Chợ quê
      </Button>
      {open && (
        <Dialog title="Kho hình Chợ quê" onEscape={() => setOpen(false)} wide>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {assets.map((asset) => (
              <li key={asset.id}>
                <button
                  type="button"
                  aria-pressed={value === asset.url}
                  className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-ink/15 bg-paper p-2 text-sm font-bold text-ink hover:border-brand aria-pressed:border-brand"
                  onClick={() => { onSelect(asset.url); setOpen(false) }}
                >
                  <img src={asset.url} alt="" className="h-20 w-full object-contain" />
                  {asset.name}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Đóng</Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
