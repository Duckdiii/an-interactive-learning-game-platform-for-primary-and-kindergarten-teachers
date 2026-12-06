// Theo GameSummary trong docs/openapi/openapi.yaml (GET /games, đã sắp theo updatedAt giảm dần, chưa phân trang).
export interface GameSummary {
  gameId: string
  title: string
  gameType: string
  subject: string
  gradeLevel: string
  status: string
  // Spec không bắt buộc ba trường dưới đây: có thể là null (game còn DRAFT, chưa có ảnh) hoặc vắng hẳn.
  shareCode?: string | null
  shareUrl?: string | null
  thumbnailUrl?: string | null
  // Thời điểm ISO 8601.
  updatedAt: string
  // null với game CUSTOM; vắng khi Backend cũ chưa trả.
  questionCount?: number | null
  // Số phiên giáo viên mở đã có học sinh chơi (không tính tự luyện) và lần gần nhất (ISO 8601, null khi chưa chơi).
  playCount?: number
  lastPlayedAt?: string | null
}

export interface GameFilters {
  subject: string
  gradeLevel: string
  status: string
}
