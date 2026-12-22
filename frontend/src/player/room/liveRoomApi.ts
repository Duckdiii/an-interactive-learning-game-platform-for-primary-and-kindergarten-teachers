import axios from 'axios'
import axiosInstance from '../../api/axiosInstance'
import type { ApiErrorResponse, ApiSuccessResponse } from '../../types/api'
import { PLAYER_REQUEST_TIMEOUT_MS } from '../api/realPlayerApi'
import type { RoomStatus } from './RoomClient'

export type LiveRoomType = 'SOLO' | 'TEAM' | 'DUEL'
export type GroupingStrategy = 'RANDOM' | 'MANUAL_ASSIGN' | 'FREE_CHOICE'

interface LiveTeam {
  teamId: string
  teamName: string
  memberCount: number
}

export interface StudentChoice {
  studentId: string
  displayName: string
  taken: boolean
}

interface LiveRoom {
  sessionId: string
  gameTitle: string
  sessionType: LiveRoomType
  status: RoomStatus
  groupingStrategy: GroupingStrategy | null
  teams: LiveTeam[]
  // Danh sách chỉ được trả cho lời mời có quyền xem roster của phòng.
  students?: StudentChoice[]
  rosterRequired?: boolean
}

export interface OpenLiveRoom {
  sessionId: string
  accessCode: string
  status: RoomStatus
  sessionType: LiveRoomType
  joinUrl?: string | null
}

export interface LiveRoomDetail extends OpenLiveRoom {
  gameTitle: string
  participants: { participantId: string; nickname: string | null; status: string; score: number; answeredCount: number; teamId: string | null }[]
  teams: LiveTeam[]
}

export type RoomAction = 'start' | 'pause' | 'resume' | 'close'

const config = { timeout: PLAYER_REQUEST_TIMEOUT_MS }
const gamePath = (gameId: string) => `/games/${encodeURIComponent(gameId)}/sessions`
const sessionPath = (sessionId: string) => `/sessions/${encodeURIComponent(sessionId)}`

const rosterConfig = (access?: string) => access
  ? { ...config, headers: { 'X-Roster-Access': access } }
  : config

export async function findLiveRoom(pin: string, rosterAccess?: string): Promise<LiveRoom | null> {
  try {
    const response = await axiosInstance.get<ApiSuccessResponse<LiveRoom>>(`/sessions/by-code/${encodeURIComponent(pin)}`, rosterConfig(rosterAccess))
    return response.data.data
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null
    throw error
  }
}

export async function openLiveRoom(
  gameId: string,
  options: { classroomId?: string } & (
    { sessionType: 'SOLO'; maxParticipants?: number } |
    { sessionType: 'DUEL' } |
    { sessionType: 'TEAM'; groupingStrategy: GroupingStrategy; teams: { teamName: string; teamColor: string }[] }
  ),
) {
  const response = await axiosInstance.post<ApiSuccessResponse<OpenLiveRoom>>(
    gamePath(gameId), options, config,
  )
  return response.data.data
}

export async function findOpenLiveRoom(gameId: string): Promise<OpenLiveRoom | null> {
  const response = await axiosInstance.get<ApiSuccessResponse<(Omit<OpenLiveRoom, 'sessionType'> & { sessionType: string })[]>>(gamePath(gameId), config)
  return response.data.data.find((item): item is OpenLiveRoom =>
    item.status !== 'CLOSED' && ['SOLO', 'TEAM', 'DUEL'].includes(item.sessionType)) ?? null
}

export async function getLiveRoom(sessionId: string) {
  const response = await axiosInstance.get<ApiSuccessResponse<LiveRoomDetail>>(sessionPath(sessionId), config)
  return response.data.data
}

export async function controlLiveRoom(sessionId: string, action: RoomAction) {
  const response = await axiosInstance.post<ApiSuccessResponse<{ status: RoomStatus }>>(`${sessionPath(sessionId)}/${action}`, undefined, config)
  return response.data.data
}

export async function joinLiveRoom(sessionId: string, who: { nickname: string } | { studentId: string }, teamId?: string, rosterAccess?: string) {
  const response = await axiosInstance.post<ApiSuccessResponse<{ participantId: string; nickname: string; team: LiveTeam | null }>>(
    `${sessionPath(sessionId)}/join`, { ...who, teamId }, rosterConfig(rosterAccess),
  )
  return { sessionId, ...response.data.data }
}

export async function assignLiveTeam(sessionId: string, participantId: string, teamId: string) {
  await axiosInstance.put(`${sessionPath(sessionId)}/participants/${encodeURIComponent(participantId)}/team`, { teamId }, config)
}

const participantConfig = (participantId: string) => ({ ...config, headers: { 'X-Participant-Id': participantId } })

export async function removeLiveParticipant(sessionId: string, participantId: string) {
  await axiosInstance.delete(`${sessionPath(sessionId)}/participants/${encodeURIComponent(participantId)}`, config)
}

export async function changeLiveTeam(sessionId: string, participantId: string, teamId: string) {
  await axiosInstance.put(`${sessionPath(sessionId)}/my-team`, { teamId }, participantConfig(participantId))
}

export async function getLiveTeamLeaderboard(sessionId: string) {
  const response = await axiosInstance.get<ApiSuccessResponse<{ teams: (LiveTeam & { rank: number; score: number })[] }>>(
    `${sessionPath(sessionId)}/leaderboard`, config,
  )
  return response.data.data.teams
}

export async function getLiveResult(sessionId: string, participantId: string) {
  const response = await axiosInstance.get<ApiSuccessResponse<{
    score: number; correctCount: number; answeredCount: number; totalQuestions: number;
  }>>(`${sessionPath(sessionId)}/my-result`, participantConfig(participantId))
  return response.data.data
}

export function liveRoomError(error: unknown, fallback: string) {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) return fallback
  const response = error.response
  if (!response || response.status >= 500) return fallback
  return response.data?.error?.message || fallback
}
