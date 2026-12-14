# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3276
- `components`: dòng 3277–5815

## Operation

| Method | Path | operationId | x-status | Dòng |
|---|---|---|---|---|
| POST | `/auth/register` | register | implemented | 78–113 |
| POST | `/auth/login` | login | implemented | 116–164 |
| POST | `/auth/refresh` | refreshToken | implemented | 167–193 |
| POST | `/auth/logout` | logout | implemented | 196–213 |
| POST | `/auth/forgot-password` | forgotPassword | implemented | 216–266 |
| POST | `/auth/reset-password` | resetPassword | implemented | 269–300 |
| GET | `/catalog/noto` |  | implemented | 303–331 |
| POST | `/games/prepare` | prepareLessonIdea | implemented | 334–394 |
| POST | `/games/generate` | generateGame | extended-pending | 397–462 |
| POST | `/games/understand` | understandGameRequest | implemented | 465–507 |
| GET | `/games` | listGames | extended-pending | 510–550 |
| GET | `/games/{gameId}` | getGame | implemented | 555–572 |
| PUT | `/games/{gameId}` | updateGame | implemented | 573–628 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 629–649 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 654–695 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 700–725 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 730–790 |
| POST | `/games/{gameId}/unpublish` | unpublishGame | implemented | 795–821 |
| POST | `/games/{gameId}/duplicate` | duplicateGame | implemented | 826–848 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 853–904 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 909–948 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 953–987 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 993–1065 |
| POST | `/games/validate-text` | validateGameText | implemented | 1068–1124 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1127–1181 |
| POST | `/media/upload` | uploadMedia | implemented | 1184–1251 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1254–1285 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1290–1335 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1336–1377 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1382–1405 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1410–1430 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1435–1454 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1459–1481 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1486–1515 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1520–1547 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1550–1574 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1575–1609 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1610–1626 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1629–1655 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1656–1693 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1694–1709 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1717–1733 |
| GET | `/classrooms` | listClassrooms | implemented | 1736–1761 |
| POST | `/classrooms` | createClassroom | implemented | 1762–1795 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1804–1841 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1842–1858 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1867–1895 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1896–1939 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1944–1987 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1997–2032 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 2035–2073 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2079–2110 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2116–2163 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2166–2209 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2214–2270 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2275–2320 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2325–2372 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2377–2437 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2442–2474 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2479–2506 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2511–2537 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2542–2580 |
| POST | `/feedback` | submitFeedback | implemented | 2583–2618 |
| GET | `/admin/feedback` | adminListFeedback | implemented | 2621–2657 |
| PUT | `/admin/feedback/{feedbackId}/status` | adminUpdateFeedbackStatus | implemented | 2660–2692 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2695–2740 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2741–2778 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2783–2801 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2802–2836 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2841–2864 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2869–2888 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2891–2953 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2956–3010 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 3013–3038 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 3041–3065 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 3066–3101 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 3104–3137 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3140–3168 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3173–3203 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3208–3227 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3230–3246 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3247–3275 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3279–3285 |
| securitySchemes | `participantId` | 3286–3292 |
| securitySchemes | `refreshCookie` | 3293–3306 |
| parameters | `GameId` | 3309–3315 |
| parameters | `InsightsSessionType` | 3316–3322 |
| parameters | `InsightsFrom` | 3323–3330 |
| parameters | `InsightsTo` | 3331–3338 |
| parameters | `InsightsClassroom` | 3339–3345 |
| parameters | `Page` | 3346–3353 |
| parameters | `Size` | 3354–3361 |
| parameters | `TeacherId` | 3362–3368 |
| parameters | `VersionId` | 3369–3375 |
| parameters | `SessionId` | 3376–3382 |
| parameters | `ParticipantId` | 3383–3389 |
| parameters | `ShareCode` | 3390–3398 |
| parameters | `QuestionId` | 3399–3406 |
| headers | `RetryAfter` | 3409–3413 |
| headers | `SetRefreshCookie` | 3414–3419 |
| headers | `ClearRefreshCookie` | 3420–3423 |
| responses | `AuthSuccess` | 3426–3444 |
| responses | `ValidationError` | 3445–3452 |
| responses | `Unauthorized` | 3453–3460 |
| responses | `GameSuccess` | 3461–3466 |
| responses | `AdminTeacherSuccess` | 3467–3477 |
| responses | `TeacherStatusSuccess` | 3478–3495 |
| responses | `AiConfigVersionSuccess` | 3496–3506 |
| responses | `BlockedWordsSuccess` | 3507–3517 |
| responses | `SessionControlSuccess` | 3518–3535 |
| responses | `Forbidden` | 3536–3542 |
| responses | `NotFound` | 3543–3548 |
| responses | `Conflict` | 3549–3556 |
| responses | `UnprocessableContent` | 3557–3570 |
| responses | `AiTimeout` | 3571–3578 |
| responses | `ServiceUnavailable` | 3579–3590 |
| responses | `RateLimited` | 3591–3599 |
| responses | `InternalError` | 3600–3605 |
| schemas | `ErrorCode` | 3608–3649 |
| schemas | `ErrorBody` | 3651–3682 |
| schemas | `ErrorResponse` | 3684–3690 |
| schemas | `Password` | 3692–3699 |
| schemas | `Role` | 3701–3703 |
| schemas | `RegisterRequest` | 3705–3730 |
| schemas | `RegisterResult` | 3732–3741 |
| schemas | `LoginRequest` | 3743–3756 |
| schemas | `TeacherInfo` | 3758–3774 |
| schemas | `AuthData` | 3776–3788 |
| schemas | `Subject` | 3790–3792 |
| schemas | `GradeLevel` | 3794–3796 |
| schemas | `GameType` | 3798–3814 |
| schemas | `GameStatus` | 3816–3818 |
| schemas | `Voice` | 3820–3831 |
| schemas | `GenerateGameRequest` | 3833–3907 |
| schemas | `UnderstandGameRequest` | 3909–3926 |
| schemas | `ReviseGameRequest` | 3928–3942 |
| schemas | `ChatTurn` | 3944–3954 |
| schemas | `GameUnderstanding` | 3956–4008 |
| schemas | `GameUnderstandingResponse` | 4010–4039 |
| schemas | `GameUnderstandingResult` | 4041–4049 |
| schemas | `GameEnvelope` | 4051–4068 |
| schemas | `CpfGameEnvelope` | 4070–4075 |
| schemas | `Question` | 4077–4091 |
| schemas | `GameResponse` | 4093–4099 |
| schemas | `CpfGameResponse` | 4101–4120 |
| schemas | `DslGameResponse` | 4122–4203 |
| schemas | `GameResult` | 4205–4211 |
| schemas | `GameSummary` | 4213–4264 |
| schemas | `CurriculumReview` | 4266–4308 |
| schemas | `PublishResult` | 4310–4326 |
| schemas | `SessionType` | 4328–4333 |
| schemas | `SessionStatus` | 4335–4337 |
| schemas | `ParticipantStatus` | 4339–4344 |
| schemas | `InteractionStatus` | 4346–4348 |
| schemas | `GroupingStrategy` | 4350–4352 |
| schemas | `TeamInfo` | 4354–4367 |
| schemas | `TeamInput` | 4369–4377 |
| schemas | `CreateSessionRequest` | 4379–4407 |
| schemas | `ClassroomInput` | 4409–4427 |
| schemas | `Classroom` | 4429–4442 |
| schemas | `ClassroomStudent` | 4444–4456 |
| schemas | `ClassroomStudentsInput` | 4458–4475 |
| schemas | `ClassroomLearningProfile` | 4477–4491 |
| schemas | `FeedbackCategory` | 4493–4495 |
| schemas | `FeedbackStatus` | 4497–4499 |
| schemas | `FeedbackInput` | 4501–4513 |
| schemas | `FeedbackReceipt` | 4515–4520 |
| schemas | `FeedbackItem` | 4522–4533 |
| schemas | `FeedbackPage` | 4535–4546 |
| schemas | `TeacherProfileTeachingFields` | 4548–4561 |
| schemas | `TeacherProfile` | 4563–4571 |
| schemas | `TeacherProfileUpdate` | 4573–4583 |
| schemas | `RememberSuggestion` | 4585–4589 |
| schemas | `SavedSuggestion` | 4591–4596 |
| schemas | `CreateSessionResult` | 4598–4622 |
| schemas | `SessionByCode` | 4624–4660 |
| schemas | `JoinRequest` | 4662–4682 |
| schemas | `JoinResult` | 4684–4702 |
| schemas | `TeamAssignRequest` | 4704–4710 |
| schemas | `StudentGameResponse` | 4712–4775 |
| schemas | `StudentOddOneOutImageQuestion` | 4777–4798 |
| schemas | `MatchingStudentItem` | 4800–4825 |
| schemas | `MatchingStudentQuestion` | 4827–4883 |
| schemas | `StudentVisualClozeImageQuestion` | 4885–4930 |
| schemas | `InteractionBase` | 4932–4943 |
| schemas | `InteractionRequest` | 4945–5093 |
| schemas | `InteractionResult` | 5095–5132 |
| schemas | `LeaderboardParticipant` | 5134–5152 |
| schemas | `LeaderboardTeam` | 5154–5174 |
| schemas | `Leaderboard` | 5176–5188 |
| schemas | `MyResult` | 5190–5236 |
| schemas | `SharedGameInfo` | 5238–5248 |
| schemas | `PlayRequest` | 5250–5258 |
| schemas | `PlayResult` | 5260–5279 |
| schemas | `SessionListItem` | 5281–5299 |
| schemas | `SessionDetail` | 5301–5347 |
| schemas | `SessionResults` | 5349–5407 |
| schemas | `QuestionInsightDetail` | 5409–5448 |
| schemas | `ReviewNeeded` | 5450–5473 |
| schemas | `GameInsights` | 5475–5505 |
| schemas | `QuestionInsight` | 5507–5539 |
| schemas | `ParticipantInteraction` | 5541–5564 |
| schemas | `PageInfo` | 5566–5581 |
| schemas | `TeacherAccountStatus` | 5583–5585 |
| schemas | `AdminBudgetConfig` | 5587–5596 |
| schemas | `AdminTeacher` | 5597–5615 |
| schemas | `AdminCreateTeacherRequest` | 5617–5632 |
| schemas | `AuditResult` | 5634–5636 |
| schemas | `AuditLogEntry` | 5638–5661 |
| schemas | `ServiceName` | 5663–5665 |
| schemas | `ServiceUsage` | 5667–5698 |
| schemas | `UsageReport` | 5700–5730 |
| schemas | `SystemStatus` | 5732–5755 |
| schemas | `AiConfigInput` | 5757–5778 |
| schemas | `AiConfigVersion` | 5780–5805 |
| schemas | `BlockedWords` | 5807–5814 |
