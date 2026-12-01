import type { PublishSettingsApi } from './PublishSettingsApi'
import { RealPublishSettingsApi } from './realPublishSettingsApi'

export { PublishSettingsNotSupportedError } from './PublishSettingsApi'
export type { PublishSettings, PublishSettingsApi } from './PublishSettingsApi'

export async function getPublishSettingsApi(): Promise<PublishSettingsApi> {
  return new RealPublishSettingsApi()
}
