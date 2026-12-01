# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3071
- `components`: dòng 3072–5511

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
| POST | `/games/{gameId}/publish` | publishGame | implemented | 719–779 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 784–835 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 840–879 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 884–918 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 924–996 |
| POST | `/games/validate-text` | validateGameText | implemented | 999–1055 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1058–1107 |
| POST | `/media/upload` | uploadMedia | implemented | 1110–1177 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1180–1211 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1216–1261 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1262–1303 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1308–1331 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1336–1356 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1361–1380 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1385–1405 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1410–1439 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1444–1471 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1474–1498 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1499–1533 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1534–1550 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1553–1579 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1580–1617 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1618–1633 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1641–1657 |
| GET | `/classrooms` | listClassrooms | implemented | 1660–1685 |
| POST | `/classrooms` | createClassroom | implemented | 1686–1719 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1728–1765 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1766–1782 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1791–1819 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1820–1863 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1868–1911 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1921–1956 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 1959–1997 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2003–2034 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2040–2087 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2090–2125 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2130–2177 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2182–2227 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2232–2279 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2284–2344 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2349–2381 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2386–2413 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2418–2444 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2449–2487 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2490–2535 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2536–2573 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2578–2596 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2597–2631 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2636–2659 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2664–2683 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2686–2748 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2751–2805 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2808–2833 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2836–2860 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2861–2896 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2899–2932 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 2935–2963 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 2968–2998 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3003–3022 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3025–3041 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3042–3070 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3074–3080 |
| securitySchemes | `participantId` | 3081–3087 |
| securitySchemes | `refreshCookie` | 3088–3101 |
| parameters | `GameId` | 3104–3110 |
| parameters | `InsightsSessionType` | 3111–3117 |
| parameters | `InsightsFrom` | 3118–3125 |
| parameters | `InsightsTo` | 3126–3133 |
| parameters | `InsightsClassroom` | 3134–3140 |
| parameters | `Page` | 3141–3148 |
| parameters | `Size` | 3149–3156 |
| parameters | `TeacherId` | 3157–3163 |
| parameters | `VersionId` | 3164–3170 |
| parameters | `SessionId` | 3171–3177 |
| parameters | `ParticipantId` | 3178–3184 |
| parameters | `ShareCode` | 3185–3193 |
| parameters | `QuestionId` | 3194–3201 |
| headers | `RetryAfter` | 3204–3208 |
| headers | `SetRefreshCookie` | 3209–3214 |
| headers | `ClearRefreshCookie` | 3215–3218 |
| responses | `AuthSuccess` | 3221–3239 |
| responses | `ValidationError` | 3240–3247 |
| responses | `Unauthorized` | 3248–3255 |
| responses | `GameSuccess` | 3256–3261 |
| responses | `AdminTeacherSuccess` | 3262–3272 |
| responses | `TeacherStatusSuccess` | 3273–3290 |
| responses | `AiConfigVersionSuccess` | 3291–3301 |
| responses | `BlockedWordsSuccess` | 3302–3312 |
| responses | `SessionControlSuccess` | 3313–3330 |
| responses | `Forbidden` | 3331–3337 |
| responses | `NotFound` | 3338–3343 |
| responses | `Conflict` | 3344–3351 |
| responses | `UnprocessableContent` | 3352–3365 |
| responses | `AiTimeout` | 3366–3373 |
| responses | `ServiceUnavailable` | 3374–3385 |
| responses | `RateLimited` | 3386–3394 |
| responses | `InternalError` | 3395–3400 |
| schemas | `ErrorCode` | 3403–3444 |
| schemas | `ErrorBody` | 3446–3477 |
| schemas | `ErrorResponse` | 3479–3485 |
| schemas | `Password` | 3487–3494 |
| schemas | `Role` | 3496–3498 |
| schemas | `RegisterRequest` | 3500–3525 |
| schemas | `RegisterResult` | 3527–3536 |
| schemas | `LoginRequest` | 3538–3551 |
| schemas | `TeacherInfo` | 3553–3569 |
| schemas | `AuthData` | 3571–3583 |
| schemas | `Subject` | 3585–3587 |
| schemas | `GradeLevel` | 3589–3591 |
| schemas | `GameType` | 3593–3609 |
| schemas | `GameStatus` | 3611–3613 |
| schemas | `Voice` | 3615–3626 |
| schemas | `GenerateGameRequest` | 3628–3702 |
| schemas | `UnderstandGameRequest` | 3704–3721 |
| schemas | `ReviseGameRequest` | 3723–3737 |
| schemas | `ChatTurn` | 3739–3749 |
| schemas | `GameUnderstanding` | 3751–3803 |
| schemas | `GameUnderstandingResponse` | 3805–3834 |
| schemas | `GameUnderstandingResult` | 3836–3844 |
| schemas | `GameEnvelope` | 3846–3863 |
| schemas | `CpfGameEnvelope` | 3865–3870 |
| schemas | `Question` | 3872–3886 |
| schemas | `GameResponse` | 3888–3894 |
| schemas | `CpfGameResponse` | 3896–3915 |
| schemas | `DslGameResponse` | 3917–3998 |
| schemas | `GameResult` | 4000–4006 |
| schemas | `GameSummary` | 4008–4045 |
| schemas | `CurriculumReview` | 4047–4089 |
| schemas | `PublishResult` | 4091–4107 |
| schemas | `SessionType` | 4109–4114 |
| schemas | `SessionStatus` | 4116–4118 |
| schemas | `ParticipantStatus` | 4120–4125 |
| schemas | `InteractionStatus` | 4127–4129 |
| schemas | `GroupingStrategy` | 4131–4133 |
| schemas | `TeamInfo` | 4135–4148 |
| schemas | `TeamInput` | 4150–4158 |
| schemas | `CreateSessionRequest` | 4160–4188 |
| schemas | `ClassroomInput` | 4190–4208 |
| schemas | `Classroom` | 4210–4223 |
| schemas | `ClassroomStudent` | 4225–4237 |
| schemas | `ClassroomStudentsInput` | 4239–4256 |
| schemas | `ClassroomLearningProfile` | 4258–4272 |
| schemas | `TeacherProfile` | 4274–4287 |
| schemas | `RememberSuggestion` | 4289–4293 |
| schemas | `SavedSuggestion` | 4295–4300 |
| schemas | `CreateSessionResult` | 4302–4326 |
| schemas | `SessionByCode` | 4328–4361 |
| schemas | `JoinRequest` | 4363–4383 |
| schemas | `JoinResult` | 4385–4403 |
| schemas | `TeamAssignRequest` | 4405–4411 |
| schemas | `StudentGameResponse` | 4413–4476 |
| schemas | `StudentOddOneOutImageQuestion` | 4478–4499 |
| schemas | `MatchingStudentItem` | 4501–4526 |
| schemas | `MatchingStudentQuestion` | 4528–4584 |
| schemas | `StudentVisualClozeImageQuestion` | 4586–4631 |
| schemas | `InteractionBase` | 4633–4644 |
| schemas | `InteractionRequest` | 4646–4794 |
| schemas | `InteractionResult` | 4796–4832 |
| schemas | `LeaderboardParticipant` | 4834–4851 |
| schemas | `LeaderboardTeam` | 4853–4873 |
| schemas | `Leaderboard` | 4875–4887 |
| schemas | `MyResult` | 4889–4934 |
| schemas | `SharedGameInfo` | 4936–4946 |
| schemas | `PlayRequest` | 4948–4956 |
| schemas | `PlayResult` | 4958–4977 |
| schemas | `SessionListItem` | 4979–4997 |
| schemas | `SessionDetail` | 4999–5044 |
| schemas | `SessionResults` | 5046–5103 |
| schemas | `QuestionInsightDetail` | 5105–5144 |
| schemas | `ReviewNeeded` | 5146–5169 |
| schemas | `GameInsights` | 5171–5201 |
| schemas | `QuestionInsight` | 5203–5235 |
| schemas | `ParticipantInteraction` | 5237–5260 |
| schemas | `PageInfo` | 5262–5277 |
| schemas | `TeacherAccountStatus` | 5279–5281 |
| schemas | `AdminBudgetConfig` | 5283–5292 |
| schemas | `AdminTeacher` | 5293–5311 |
| schemas | `AdminCreateTeacherRequest` | 5313–5328 |
| schemas | `AuditResult` | 5330–5332 |
| schemas | `AuditLogEntry` | 5334–5357 |
| schemas | `ServiceName` | 5359–5361 |
| schemas | `ServiceUsage` | 5363–5394 |
| schemas | `UsageReport` | 5396–5426 |
| schemas | `SystemStatus` | 5428–5451 |
| schemas | `AiConfigInput` | 5453–5474 |
| schemas | `AiConfigVersion` | 5476–5501 |
| schemas | `BlockedWords` | 5503–5510 |
