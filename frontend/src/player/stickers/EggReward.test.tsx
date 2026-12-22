import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { openEgg, ownedStickers } from '../../utils/stickerStorage'
import EggReward from './EggReward'
import { STICKER_IDS, STICKERS } from './stickers'

vi.mock('../audio/optionSpeech', () => ({ speakText: vi.fn() }))

beforeEach(() => window.localStorage.clear())

it('opens one egg per play and keeps the sticker after coming back', () => {
  const view = render(<EggReward playKey="play-1" />)
  fireEvent.click(screen.getByRole('button', { name: /chạm/i }))
  const [owned] = ownedStickers()
  expect(screen.getByRole('status')).toHaveTextContent(STICKERS.find((item) => item.id === owned)!.name)
  view.unmount()

  render(<EggReward playKey="play-1" />)
  expect(screen.queryByRole('button', { name: /chạm/i })).toBeNull()
  expect(ownedStickers()).toEqual([owned])
})

it('survives broken stored data and a full storage', () => {
  window.localStorage.setItem('aigame_stickers_v1', '{"owned":[1],"opened":[null]}')
  expect(ownedStickers()).toEqual([])

  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  const reward = openEgg('full', STICKER_IDS)
  expect(openEgg('full', STICKER_IDS)).toEqual(reward)
  expect(ownedStickers()).toEqual([reward.stickerId])
  setItem.mockRestore()
  openEgg('after', STICKER_IDS)
  expect(ownedStickers()).toHaveLength(2)
})

it('gives missing stickers first, then repeats once the book is full', () => {
  const rewards = STICKER_IDS.map((_, index) => openEgg(`play-${index}`, STICKER_IDS))
  expect(new Set(rewards.map((reward) => reward.stickerId)).size).toBe(STICKER_IDS.length)
  expect(openEgg('extra', STICKER_IDS).isNew).toBe(false)
  expect(ownedStickers()).toHaveLength(STICKER_IDS.length)
})
