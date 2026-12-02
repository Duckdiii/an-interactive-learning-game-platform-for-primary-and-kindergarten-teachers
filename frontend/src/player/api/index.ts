import type { PlayerApi } from './PlayerApi'
import { RealPlayerApi } from './realPlayerApi'

export { PlayerApiNotSupportedError } from './PlayerApi'
export type { PlayerApi } from './PlayerApi'

let realInstance: PlayerApi | undefined

export async function getPlayerApi(): Promise<PlayerApi> {
  return (realInstance ??= new RealPlayerApi())
}
