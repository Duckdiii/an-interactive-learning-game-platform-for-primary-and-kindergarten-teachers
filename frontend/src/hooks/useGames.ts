import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { deleteGames, duplicateGame, listGames, unpublishGame } from '../services/gamesService'
import type { GameSummary } from '../types/game-summary.types'
import { markNewGames } from '../utils/newGames'
import { useTeacherIdentity } from './useTeacherIdentity'

// Mặc định react-query thử lại 3 lần (hơn 7 giây mới báo lỗi). Lệnh đọc danh sách chỉ thử lại 1 lần, và không thử
// lại khi đã quá hạn (máy chủ treo): thử lại chỉ làm giáo viên chờ gấp đôi mà hiếm khi có kết quả khác.
export function shouldRetryGames(failureCount: number, error: unknown) {
  const isTimeout =
    axios.isAxiosError(error) &&
    (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')

  return failureCount < 1 && !isTimeout
}

// Dùng chung để trình soạn thảo làm mới danh sách sau khi lưu.
export const gamesQueryKey = (owner: string) => ['games', owner] as const

const NO_FILTERS = { subject: '', gradeLevel: '', status: '' }

// Tải toàn bộ danh sách game của giáo viên MỘT lần (API chưa phân trang, đã sắp theo updatedAt giảm dần) rồi lọc,
// tìm kiếm, đếm ở máy. Nhờ vậy đổi bộ lọc không phải chờ tải lại và Trang chủ dùng chung dữ liệu với "Trò chơi của tôi".
// Khóa truy vấn có danh tính giáo viên: máy dùng chung ở trường, cô B đăng nhập sau cô A không bao giờ thấy danh sách
// (kèm mã chơi) còn trong bộ nhớ đệm của cô A.
export function useGames() {
  const { cacheOwner } = useTeacherIdentity()

  return useQuery({
    queryKey: gamesQueryKey(cacheOwner ?? ''),
    queryFn: () => listGames(NO_FILTERS),
    // Chưa biết là ai thì không tải: không có khóa bộ nhớ đệm chung cho "người lạ".
    enabled: cacheOwner !== null,
    retry: shouldRetryGames,
  })
}

// Xóa nhiều game rồi tải lại danh sách (kể cả khi chỉ xóa được một phần).
export function useDeleteGames() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (gameIds: ReadonlyArray<string>) => deleteGames(gameIds),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['games'] }),
  })
}

// Nhân bản game thành bản nháp mới, gắn nhãn "Mới" và làm mới danh sách.
export function useDuplicateGame() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (gameId: string) => duplicateGame(gameId),
    onSuccess: (copy) => {
      markNewGames([copy.gameId])
      void queryClient.invalidateQueries({ queryKey: ['games'] })
    },
  })
}

// Hủy xuất bản game về Bản nháp, làm mới cả danh sách và bộ nhớ đệm chi tiết game.
export function useUnpublishGame() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (gameId: string) => unpublishGame(gameId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['games'] })
      void queryClient.invalidateQueries({ queryKey: ['game'] })
    },
  })
}

export interface GameStats {
  total: number
  draft: number
  published: number
}

export function countGames(games: ReadonlyArray<GameSummary>): GameStats {
  return {
    total: games.length,
    draft: games.filter((game) => game.status === 'DRAFT').length,
    published: games.filter((game) => game.status === 'PUBLISHED').length,
  }
}

// Mới cập nhật nhất trước (không tin hoàn toàn vào thứ tự của máy chủ).
export function sortByUpdatedDesc(games: ReadonlyArray<GameSummary>) {
  return [...games].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  )
}
