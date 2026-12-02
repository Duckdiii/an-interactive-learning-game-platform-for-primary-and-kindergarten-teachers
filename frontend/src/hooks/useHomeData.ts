import { useQuery } from '@tanstack/react-query'
import { getHomeApi, HomeApiNotSupportedError } from '../services/home'
import type {
  GameInsights,
  HomeApi,
  InsightsRange,
  InsightsSessionType,
  LiveSession,
  ReviewNeeded,
} from '../services/home'
import { useTeacherIdentity } from './useTeacherIdentity'

export const REVIEW_LIMIT = 3

interface HomeList<T> {
  items: T[]
}

// Endpoint chưa có (NotSupported) coi như danh sách trống để màn hình hiện trạng thái trống, không báo lỗi.
async function load<T>(fetch: (api: HomeApi) => Promise<T[]>): Promise<HomeList<T>> {
  const api = await getHomeApi()

  try {
    return { items: await fetch(api) }
  } catch (error) {
    if (error instanceof HomeApiNotSupportedError) return { items: [] }
    throw error
  }
}

export function useLiveSessions() {
  const { cacheOwner } = useTeacherIdentity()

  return useQuery({
    queryKey: ['home', 'live-sessions', cacheOwner ?? ''],
    queryFn: () => load<LiveSession>((api) => api.listLiveSessions()),
    enabled: cacheOwner !== null,
    retry: 1,
  })
}

export function useReviewNeeded() {
  const { cacheOwner } = useTeacherIdentity()

  return useQuery({
    queryKey: ['home', 'review-needed', cacheOwner ?? ''],
    queryFn: () => load<ReviewNeeded>((api) => api.listReviewNeeded(REVIEW_LIMIT)),
    enabled: cacheOwner !== null,
    retry: 1,
  })
}

export interface InsightsResult {
  // null khi Backend chưa có endpoint (NotSupported): trang hiện "Chưa có số liệu", không báo lỗi.
  insights: GameInsights | null
}

// Chỉ truyền khoảng ngày khi có, để lời gọi không mang thêm đối số rỗng.
const hasRange = (range?: InsightsRange): range is InsightsRange =>
  Boolean(range?.from || range?.to || range?.classroomId)

export function useGameInsights(gameId: string | null, sessionType?: InsightsSessionType, range?: InsightsRange) {
  const { cacheOwner } = useTeacherIdentity()

  return useQuery({
    queryKey: ['results', 'insights', cacheOwner ?? '', gameId ?? '', sessionType ?? 'ALL', range?.from ?? '', range?.to ?? '', range?.classroomId ?? ''],
    queryFn: async (): Promise<InsightsResult> => {
      const api = await getHomeApi()

      try {
        const insights = hasRange(range)
          ? await api.getGameInsights(gameId ?? '', sessionType, range)
          : await api.getGameInsights(gameId ?? '', sessionType)

        return { insights }
      } catch (error) {
        if (error instanceof HomeApiNotSupportedError) return { insights: null }
        throw error
      }
    },
    enabled: cacheOwner !== null && gameId !== null,
    retry: 1,
  })
}

/** Chi tiết một câu (phân bố đáp án); chỉ tải khi cô chọn một câu. */
export function useQuestionInsights(
  gameId: string,
  questionId: string | null,
  sessionType?: InsightsSessionType,
  range?: InsightsRange,
) {
  const { cacheOwner } = useTeacherIdentity()

  return useQuery({
    queryKey: ['results', 'question', cacheOwner ?? '', gameId, questionId ?? '', sessionType ?? 'ALL', range?.from ?? '', range?.to ?? '', range?.classroomId ?? ''],
    queryFn: async () => {
      const api = await getHomeApi()

      return api.getQuestionInsights(gameId, questionId ?? '', sessionType, range)
    },
    enabled: cacheOwner !== null && questionId !== null,
    retry: 1,
  })
}
