import type { HomeApi } from './HomeApi'
import { RealHomeApi } from './realHomeApi'

export { HomeApiNotSupportedError } from './HomeApi'
export type {
  AnswerShare,
  CommonWrong,
  GameInsights,
  HomeApi,
  InsightsRange,
  InsightsSessionType,
  LiveSession,
  QuestionInsight,
  QuestionInsightDetail,
  ReviewNeeded,
} from './HomeApi'

export async function getHomeApi(): Promise<HomeApi> {
  return new RealHomeApi()
}
