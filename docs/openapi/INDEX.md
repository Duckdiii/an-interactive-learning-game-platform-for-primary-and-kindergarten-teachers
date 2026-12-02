# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3085
- `components`: dòng 3086–5525

## Operation

| Method | Path | operationId | x-status | Dòng |
|---|---|---|---|---|
| POST | `/auth/register` | register | extended-pending | 78–113 |
| POST | `/auth/login` | login | implemented | 116–164 |
| POST | `/auth/refresh` | refreshToken | implemented | 167–193 |
| POST | `/auth/logout` | logout | implemented | 196–213 |
| POST | `/auth/forgot-password` | forgotPassword | implemented | 216–266 |
| POST | `/auth/reset-password` | resetPassword | implemented | 269–300 |
| GET | `/catalog/noto` |  | implemented | 303–331 |
| POST | `/games/prepare` | prepareLessonIdea | implemented | 334–394 |
| POST | `/games/generate` | generateGame | extended-pending | 397–462 |
| POST | `/games/understand` | understandGameRequest | implemented | 465–507 |
| GET | `/games` | listGames | extended-pending | 510–548 |
| GET | `/games/{gameId}` | getGame | implemented | 553–570 |
| PUT | `/games/{gameId}` | updateGame | implemented | 571–626 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 627–647 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 652–693 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 698–723 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 728–788 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 793–844 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 849–888 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 893–927 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 933–1005 |
| POST | `/games/validate-text` | validateGameText | implemented | 1008–1064 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1067–1121 |
| POST | `/media/upload` | uploadMedia | implemented | 1124–1191 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1194–1225 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1230–1275 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1276–1317 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1322–1345 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1350–1370 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1375–1394 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1399–1419 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1424–1453 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1458–1485 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1488–1512 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1513–1547 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1548–1564 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1567–1593 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1594–1631 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1632–1647 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1655–1671 |
| GET | `/classrooms` | listClassrooms | implemented | 1674–1699 |
| POST | `/classrooms` | createClassroom | implemented | 1700–1733 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1742–1779 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1780–1796 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1805–1833 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1834–1877 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1882–1925 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1935–1970 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 1973–2011 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2017–2048 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2054–2101 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2104–2139 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2144–2191 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2196–2241 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2246–2293 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2298–2358 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2363–2395 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2400–2427 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2432–2458 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2463–2501 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2504–2549 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2550–2587 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2592–2610 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2611–2645 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2650–2673 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2678–2697 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2700–2762 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2765–2819 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2822–2847 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2850–2874 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2875–2910 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2913–2946 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 2949–2977 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 2982–3012 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3017–3036 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3039–3055 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3056–3084 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3088–3094 |
| securitySchemes | `participantId` | 3095–3101 |
| securitySchemes | `refreshCookie` | 3102–3115 |
| parameters | `GameId` | 3118–3124 |
| parameters | `InsightsSessionType` | 3125–3131 |
| parameters | `InsightsFrom` | 3132–3139 |
| parameters | `InsightsTo` | 3140–3147 |
| parameters | `InsightsClassroom` | 3148–3154 |
| parameters | `Page` | 3155–3162 |
| parameters | `Size` | 3163–3170 |
| parameters | `TeacherId` | 3171–3177 |
| parameters | `VersionId` | 3178–3184 |
| parameters | `SessionId` | 3185–3191 |
| parameters | `ParticipantId` | 3192–3198 |
| parameters | `ShareCode` | 3199–3207 |
| parameters | `QuestionId` | 3208–3215 |
| headers | `RetryAfter` | 3218–3222 |
| headers | `SetRefreshCookie` | 3223–3228 |
| headers | `ClearRefreshCookie` | 3229–3232 |
| responses | `AuthSuccess` | 3235–3253 |
| responses | `ValidationError` | 3254–3261 |
| responses | `Unauthorized` | 3262–3269 |
| responses | `GameSuccess` | 3270–3275 |
| responses | `AdminTeacherSuccess` | 3276–3286 |
| responses | `TeacherStatusSuccess` | 3287–3304 |
| responses | `AiConfigVersionSuccess` | 3305–3315 |
| responses | `BlockedWordsSuccess` | 3316–3326 |
| responses | `SessionControlSuccess` | 3327–3344 |
| responses | `Forbidden` | 3345–3351 |
| responses | `NotFound` | 3352–3357 |
| responses | `Conflict` | 3358–3365 |
| responses | `UnprocessableContent` | 3366–3379 |
| responses | `AiTimeout` | 3380–3387 |
| responses | `ServiceUnavailable` | 3388–3399 |
| responses | `RateLimited` | 3400–3408 |
| responses | `InternalError` | 3409–3414 |
| schemas | `ErrorCode` | 3417–3458 |
| schemas | `ErrorBody` | 3460–3491 |
| schemas | `ErrorResponse` | 3493–3499 |
| schemas | `Password` | 3501–3508 |
| schemas | `Role` | 3510–3512 |
| schemas | `RegisterRequest` | 3514–3539 |
| schemas | `RegisterResult` | 3541–3550 |
| schemas | `LoginRequest` | 3552–3565 |
| schemas | `TeacherInfo` | 3567–3583 |
| schemas | `AuthData` | 3585–3597 |
| schemas | `Subject` | 3599–3601 |
| schemas | `GradeLevel` | 3603–3605 |
| schemas | `GameType` | 3607–3623 |
| schemas | `GameStatus` | 3625–3627 |
| schemas | `Voice` | 3629–3640 |
| schemas | `GenerateGameRequest` | 3642–3716 |
| schemas | `UnderstandGameRequest` | 3718–3735 |
| schemas | `ReviseGameRequest` | 3737–3751 |
| schemas | `ChatTurn` | 3753–3763 |
| schemas | `GameUnderstanding` | 3765–3817 |
| schemas | `GameUnderstandingResponse` | 3819–3848 |
| schemas | `GameUnderstandingResult` | 3850–3858 |
| schemas | `GameEnvelope` | 3860–3877 |
| schemas | `CpfGameEnvelope` | 3879–3884 |
| schemas | `Question` | 3886–3900 |
| schemas | `GameResponse` | 3902–3908 |
| schemas | `CpfGameResponse` | 3910–3929 |
| schemas | `DslGameResponse` | 3931–4012 |
| schemas | `GameResult` | 4014–4020 |
| schemas | `GameSummary` | 4022–4059 |
| schemas | `CurriculumReview` | 4061–4103 |
| schemas | `PublishResult` | 4105–4121 |
| schemas | `SessionType` | 4123–4128 |
| schemas | `SessionStatus` | 4130–4132 |
| schemas | `ParticipantStatus` | 4134–4139 |
| schemas | `InteractionStatus` | 4141–4143 |
| schemas | `GroupingStrategy` | 4145–4147 |
| schemas | `TeamInfo` | 4149–4162 |
| schemas | `TeamInput` | 4164–4172 |
| schemas | `CreateSessionRequest` | 4174–4202 |
| schemas | `ClassroomInput` | 4204–4222 |
| schemas | `Classroom` | 4224–4237 |
| schemas | `ClassroomStudent` | 4239–4251 |
| schemas | `ClassroomStudentsInput` | 4253–4270 |
| schemas | `ClassroomLearningProfile` | 4272–4286 |
| schemas | `TeacherProfile` | 4288–4301 |
| schemas | `RememberSuggestion` | 4303–4307 |
| schemas | `SavedSuggestion` | 4309–4314 |
| schemas | `CreateSessionResult` | 4316–4340 |
| schemas | `SessionByCode` | 4342–4375 |
| schemas | `JoinRequest` | 4377–4397 |
| schemas | `JoinResult` | 4399–4417 |
| schemas | `TeamAssignRequest` | 4419–4425 |
| schemas | `StudentGameResponse` | 4427–4490 |
| schemas | `StudentOddOneOutImageQuestion` | 4492–4513 |
| schemas | `MatchingStudentItem` | 4515–4540 |
| schemas | `MatchingStudentQuestion` | 4542–4598 |
| schemas | `StudentVisualClozeImageQuestion` | 4600–4645 |
| schemas | `InteractionBase` | 4647–4658 |
| schemas | `InteractionRequest` | 4660–4808 |
| schemas | `InteractionResult` | 4810–4846 |
| schemas | `LeaderboardParticipant` | 4848–4865 |
| schemas | `LeaderboardTeam` | 4867–4887 |
| schemas | `Leaderboard` | 4889–4901 |
| schemas | `MyResult` | 4903–4948 |
| schemas | `SharedGameInfo` | 4950–4960 |
| schemas | `PlayRequest` | 4962–4970 |
| schemas | `PlayResult` | 4972–4991 |
| schemas | `SessionListItem` | 4993–5011 |
| schemas | `SessionDetail` | 5013–5058 |
| schemas | `SessionResults` | 5060–5117 |
| schemas | `QuestionInsightDetail` | 5119–5158 |
| schemas | `ReviewNeeded` | 5160–5183 |
| schemas | `GameInsights` | 5185–5215 |
| schemas | `QuestionInsight` | 5217–5249 |
| schemas | `ParticipantInteraction` | 5251–5274 |
| schemas | `PageInfo` | 5276–5291 |
| schemas | `TeacherAccountStatus` | 5293–5295 |
| schemas | `AdminBudgetConfig` | 5297–5306 |
| schemas | `AdminTeacher` | 5307–5325 |
| schemas | `AdminCreateTeacherRequest` | 5327–5342 |
| schemas | `AuditResult` | 5344–5346 |
| schemas | `AuditLogEntry` | 5348–5371 |
| schemas | `ServiceName` | 5373–5375 |
| schemas | `ServiceUsage` | 5377–5408 |
| schemas | `UsageReport` | 5410–5440 |
| schemas | `SystemStatus` | 5442–5465 |
| schemas | `AiConfigInput` | 5467–5488 |
| schemas | `AiConfigVersion` | 5490–5515 |
| schemas | `BlockedWords` | 5517–5524 |
