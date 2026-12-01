# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3061
- `components`: dòng 3062–5497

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
| POST | `/games/prepare` | prepareLessonIdea | implemented | 334–391 |
| POST | `/games/generate` | generateGame | extended-pending | 394–459 |
| POST | `/games/understand` | understandGameRequest | implemented | 462–501 |
| GET | `/games` | listGames | extended-pending | 504–542 |
| GET | `/games/{gameId}` | getGame | implemented | 547–564 |
| PUT | `/games/{gameId}` | updateGame | implemented | 565–620 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 621–641 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 646–684 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 689–714 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 719–769 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 774–825 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 830–869 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 874–908 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 914–986 |
| POST | `/games/validate-text` | validateGameText | implemented | 989–1045 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1048–1097 |
| POST | `/media/upload` | uploadMedia | implemented | 1100–1167 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1170–1201 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1206–1251 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1252–1293 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1298–1321 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1326–1346 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1351–1370 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1375–1395 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1400–1429 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1434–1461 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1464–1488 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1489–1523 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1524–1540 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1543–1569 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1570–1607 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1608–1623 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1631–1647 |
| GET | `/classrooms` | listClassrooms | implemented | 1650–1675 |
| POST | `/classrooms` | createClassroom | implemented | 1676–1709 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1718–1755 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1756–1772 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1781–1809 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1810–1853 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1858–1901 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1911–1946 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 1949–1987 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 1993–2024 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2030–2077 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2080–2115 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2120–2167 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2172–2217 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2222–2269 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2274–2334 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2339–2371 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2376–2403 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2408–2434 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2439–2477 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2480–2525 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2526–2563 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2568–2586 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2587–2621 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2626–2649 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2654–2673 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2676–2738 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2741–2795 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2798–2823 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2826–2850 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2851–2886 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2889–2922 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 2925–2953 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 2958–2988 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 2993–3012 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3015–3031 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3032–3060 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3064–3070 |
| securitySchemes | `participantId` | 3071–3077 |
| securitySchemes | `refreshCookie` | 3078–3091 |
| parameters | `GameId` | 3094–3100 |
| parameters | `InsightsSessionType` | 3101–3107 |
| parameters | `InsightsFrom` | 3108–3115 |
| parameters | `InsightsTo` | 3116–3123 |
| parameters | `InsightsClassroom` | 3124–3130 |
| parameters | `Page` | 3131–3138 |
| parameters | `Size` | 3139–3146 |
| parameters | `TeacherId` | 3147–3153 |
| parameters | `VersionId` | 3154–3160 |
| parameters | `SessionId` | 3161–3167 |
| parameters | `ParticipantId` | 3168–3174 |
| parameters | `ShareCode` | 3175–3183 |
| parameters | `QuestionId` | 3184–3191 |
| headers | `RetryAfter` | 3194–3198 |
| headers | `SetRefreshCookie` | 3199–3204 |
| headers | `ClearRefreshCookie` | 3205–3208 |
| responses | `AuthSuccess` | 3211–3229 |
| responses | `ValidationError` | 3230–3237 |
| responses | `Unauthorized` | 3238–3245 |
| responses | `GameSuccess` | 3246–3251 |
| responses | `AdminTeacherSuccess` | 3252–3262 |
| responses | `TeacherStatusSuccess` | 3263–3280 |
| responses | `AiConfigVersionSuccess` | 3281–3291 |
| responses | `BlockedWordsSuccess` | 3292–3302 |
| responses | `SessionControlSuccess` | 3303–3320 |
| responses | `Forbidden` | 3321–3327 |
| responses | `NotFound` | 3328–3333 |
| responses | `Conflict` | 3334–3341 |
| responses | `UnprocessableContent` | 3342–3355 |
| responses | `AiTimeout` | 3356–3363 |
| responses | `ServiceUnavailable` | 3364–3373 |
| responses | `RateLimited` | 3374–3382 |
| responses | `InternalError` | 3383–3388 |
| schemas | `ErrorCode` | 3391–3430 |
| schemas | `ErrorBody` | 3432–3463 |
| schemas | `ErrorResponse` | 3465–3471 |
| schemas | `Password` | 3473–3480 |
| schemas | `Role` | 3482–3484 |
| schemas | `RegisterRequest` | 3486–3511 |
| schemas | `RegisterResult` | 3513–3522 |
| schemas | `LoginRequest` | 3524–3537 |
| schemas | `TeacherInfo` | 3539–3555 |
| schemas | `AuthData` | 3557–3569 |
| schemas | `Subject` | 3571–3573 |
| schemas | `GradeLevel` | 3575–3577 |
| schemas | `GameType` | 3579–3595 |
| schemas | `GameStatus` | 3597–3599 |
| schemas | `Voice` | 3601–3612 |
| schemas | `GenerateGameRequest` | 3614–3688 |
| schemas | `UnderstandGameRequest` | 3690–3707 |
| schemas | `ReviseGameRequest` | 3709–3723 |
| schemas | `ChatTurn` | 3725–3735 |
| schemas | `GameUnderstanding` | 3737–3789 |
| schemas | `GameUnderstandingResponse` | 3791–3820 |
| schemas | `GameUnderstandingResult` | 3822–3830 |
| schemas | `GameEnvelope` | 3832–3849 |
| schemas | `CpfGameEnvelope` | 3851–3856 |
| schemas | `Question` | 3858–3872 |
| schemas | `GameResponse` | 3874–3880 |
| schemas | `CpfGameResponse` | 3882–3901 |
| schemas | `DslGameResponse` | 3903–3984 |
| schemas | `GameResult` | 3986–3992 |
| schemas | `GameSummary` | 3994–4031 |
| schemas | `CurriculumReview` | 4033–4075 |
| schemas | `PublishResult` | 4077–4093 |
| schemas | `SessionType` | 4095–4100 |
| schemas | `SessionStatus` | 4102–4104 |
| schemas | `ParticipantStatus` | 4106–4111 |
| schemas | `InteractionStatus` | 4113–4115 |
| schemas | `GroupingStrategy` | 4117–4119 |
| schemas | `TeamInfo` | 4121–4134 |
| schemas | `TeamInput` | 4136–4144 |
| schemas | `CreateSessionRequest` | 4146–4174 |
| schemas | `ClassroomInput` | 4176–4194 |
| schemas | `Classroom` | 4196–4209 |
| schemas | `ClassroomStudent` | 4211–4223 |
| schemas | `ClassroomStudentsInput` | 4225–4242 |
| schemas | `ClassroomLearningProfile` | 4244–4258 |
| schemas | `TeacherProfile` | 4260–4273 |
| schemas | `RememberSuggestion` | 4275–4279 |
| schemas | `SavedSuggestion` | 4281–4286 |
| schemas | `CreateSessionResult` | 4288–4312 |
| schemas | `SessionByCode` | 4314–4347 |
| schemas | `JoinRequest` | 4349–4369 |
| schemas | `JoinResult` | 4371–4389 |
| schemas | `TeamAssignRequest` | 4391–4397 |
| schemas | `StudentGameResponse` | 4399–4462 |
| schemas | `StudentOddOneOutImageQuestion` | 4464–4485 |
| schemas | `MatchingStudentItem` | 4487–4512 |
| schemas | `MatchingStudentQuestion` | 4514–4570 |
| schemas | `StudentVisualClozeImageQuestion` | 4572–4617 |
| schemas | `InteractionBase` | 4619–4630 |
| schemas | `InteractionRequest` | 4632–4780 |
| schemas | `InteractionResult` | 4782–4818 |
| schemas | `LeaderboardParticipant` | 4820–4837 |
| schemas | `LeaderboardTeam` | 4839–4859 |
| schemas | `Leaderboard` | 4861–4873 |
| schemas | `MyResult` | 4875–4920 |
| schemas | `SharedGameInfo` | 4922–4932 |
| schemas | `PlayRequest` | 4934–4942 |
| schemas | `PlayResult` | 4944–4963 |
| schemas | `SessionListItem` | 4965–4983 |
| schemas | `SessionDetail` | 4985–5030 |
| schemas | `SessionResults` | 5032–5089 |
| schemas | `QuestionInsightDetail` | 5091–5130 |
| schemas | `ReviewNeeded` | 5132–5155 |
| schemas | `GameInsights` | 5157–5187 |
| schemas | `QuestionInsight` | 5189–5221 |
| schemas | `ParticipantInteraction` | 5223–5246 |
| schemas | `PageInfo` | 5248–5263 |
| schemas | `TeacherAccountStatus` | 5265–5267 |
| schemas | `AdminBudgetConfig` | 5269–5278 |
| schemas | `AdminTeacher` | 5279–5297 |
| schemas | `AdminCreateTeacherRequest` | 5299–5314 |
| schemas | `AuditResult` | 5316–5318 |
| schemas | `AuditLogEntry` | 5320–5343 |
| schemas | `ServiceName` | 5345–5347 |
| schemas | `ServiceUsage` | 5349–5380 |
| schemas | `UsageReport` | 5382–5412 |
| schemas | `SystemStatus` | 5414–5437 |
| schemas | `AiConfigInput` | 5439–5460 |
| schemas | `AiConfigVersion` | 5462–5487 |
| schemas | `BlockedWords` | 5489–5496 |
