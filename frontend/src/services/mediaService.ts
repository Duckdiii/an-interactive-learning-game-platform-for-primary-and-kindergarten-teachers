import { postMedia } from '../api/mediaApi'
import type { UploadedMedia, UploadOptions } from '../api/mediaApi'
import axiosInstance from '../api/axiosInstance'
import type { MediaKind } from '../utils/mediaFile'

/** Giọng đọc của game (nữ hoặc nam), gửi kèm khi AI sinh hoặc làm lại game. */
export type VoiceGender = 'FEMALE' | 'MALE'

export interface PexelsImage {
  id: number
  url: string
  thumbnailUrl: string
  alt?: string
  photographer?: string
}

/** Tìm kiếm ảnh Pexels qua backend proxy bảo vệ API key */
export async function searchPexelsImages(query: string, perPage = 12, signal?: AbortSignal): Promise<PexelsImage[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  const res = await axiosInstance.get<{ success: boolean; data: { images: PexelsImage[] } }>('/media/pexels-search', {
    params: { query: trimmed, perPage },
    signal,
  })
  return res.data?.data?.images ?? []
}

/** Tải ảnh hoặc âm thanh của giáo viên lên (UC-05 1a): POST /media/upload. */
export function uploadMedia(file: File, _kind: MediaKind, options: UploadOptions = {}): Promise<UploadedMedia> {
  return postMedia(file, options)
}
