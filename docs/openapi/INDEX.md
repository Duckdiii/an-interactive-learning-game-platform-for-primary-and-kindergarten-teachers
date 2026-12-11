# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3147
- `components`: dòng 3148–5606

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
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2166–2201 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2206–2253 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2258–2303 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2308–2355 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2360–2420 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2425–2457 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2462–2489 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2494–2520 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2525–2563 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2566–2611 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2612–2649 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2654–2672 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2673–2707 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2712–2735 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2740–2759 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2762–2824 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2827–2881 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2884–2909 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2912–2936 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2937–2972 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2975–3008 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3011–3039 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3044–3074 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3079–3098 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3101–3117 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3118–3146 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3150–3156 |
| securitySchemes | `participantId` | 3157–3163 |
| securitySchemes | `refreshCookie` | 3164–3177 |
| parameters | `GameId` | 3180–3186 |
| parameters | `InsightsSessionType` | 3187–3193 |
| parameters | `InsightsFrom` | 3194–3201 |
| parameters | `InsightsTo` | 3202–3209 |
| parameters | `InsightsClassroom` | 3210–3216 |
| parameters | `Page` | 3217–3224 |
| parameters | `Size` | 3225–3232 |
| parameters | `TeacherId` | 3233–3239 |
| parameters | `VersionId` | 3240–3246 |
| parameters | `SessionId` | 3247–3253 |
| parameters | `ParticipantId` | 3254–3260 |
| parameters | `ShareCode` | 3261–3269 |
| parameters | `QuestionId` | 3270–3277 |
| headers | `RetryAfter` | 3280–3284 |
| headers | `SetRefreshCookie` | 3285–3290 |
| headers | `ClearRefreshCookie` | 3291–3294 |
| responses | `AuthSuccess` | 3297–3315 |
| responses | `ValidationError` | 3316–3323 |
| responses | `Unauthorized` | 3324–3331 |
| responses | `GameSuccess` | 3332–3337 |
| responses | `AdminTeacherSuccess` | 3338–3348 |
| responses | `TeacherStatusSuccess` | 3349–3366 |
| responses | `AiConfigVersionSuccess` | 3367–3377 |
| responses | `BlockedWordsSuccess` | 3378–3388 |
| responses | `SessionControlSuccess` | 3389–3406 |
| responses | `Forbidden` | 3407–3413 |
| responses | `NotFound` | 3414–3419 |
| responses | `Conflict` | 3420–3427 |
| responses | `UnprocessableContent` | 3428–3441 |
| responses | `AiTimeout` | 3442–3449 |
| responses | `ServiceUnavailable` | 3450–3461 |
| responses | `RateLimited` | 3462–3470 |
| responses | `InternalError` | 3471–3476 |
| schemas | `ErrorCode` | 3479–3520 |
| schemas | `ErrorBody` | 3522–3553 |
| schemas | `ErrorResponse` | 3555–3561 |
| schemas | `Password` | 3563–3570 |
| schemas | `Role` | 3572–3574 |
| schemas | `RegisterRequest` | 3576–3601 |
| schemas | `RegisterResult` | 3603–3612 |
| schemas | `LoginRequest` | 3614–3627 |
| schemas | `TeacherInfo` | 3629–3645 |
| schemas | `AuthData` | 3647–3659 |
| schemas | `Subject` | 3661–3663 |
| schemas | `GradeLevel` | 3665–3667 |
| schemas | `GameType` | 3669–3685 |
| schemas | `GameStatus` | 3687–3689 |
| schemas | `Voice` | 3691–3702 |
| schemas | `GenerateGameRequest` | 3704–3778 |
| schemas | `UnderstandGameRequest` | 3780–3797 |
| schemas | `ReviseGameRequest` | 3799–3813 |
| schemas | `ChatTurn` | 3815–3825 |
| schemas | `GameUnderstanding` | 3827–3879 |
| schemas | `GameUnderstandingResponse` | 3881–3910 |
| schemas | `GameUnderstandingResult` | 3912–3920 |
| schemas | `GameEnvelope` | 3922–3939 |
| schemas | `CpfGameEnvelope` | 3941–3946 |
| schemas | `Question` | 3948–3962 |
| schemas | `GameResponse` | 3964–3970 |
| schemas | `CpfGameResponse` | 3972–3991 |
| schemas | `DslGameResponse` | 3993–4074 |
| schemas | `GameResult` | 4076–4082 |
| schemas | `GameSummary` | 4084–4135 |
| schemas | `CurriculumReview` | 4137–4179 |
| schemas | `PublishResult` | 4181–4197 |
| schemas | `SessionType` | 4199–4204 |
| schemas | `SessionStatus` | 4206–4208 |
| schemas | `ParticipantStatus` | 4210–4215 |
| schemas | `InteractionStatus` | 4217–4219 |
| schemas | `GroupingStrategy` | 4221–4223 |
| schemas | `TeamInfo` | 4225–4238 |
| schemas | `TeamInput` | 4240–4248 |
| schemas | `CreateSessionRequest` | 4250–4278 |
| schemas | `ClassroomInput` | 4280–4298 |
| schemas | `Classroom` | 4300–4313 |
| schemas | `ClassroomStudent` | 4315–4327 |
| schemas | `ClassroomStudentsInput` | 4329–4346 |
| schemas | `ClassroomLearningProfile` | 4348–4362 |
| schemas | `TeacherProfile` | 4364–4377 |
| schemas | `RememberSuggestion` | 4379–4383 |
| schemas | `SavedSuggestion` | 4385–4390 |
| schemas | `CreateSessionResult` | 4392–4416 |
| schemas | `SessionByCode` | 4418–4451 |
| schemas | `JoinRequest` | 4453–4473 |
| schemas | `JoinResult` | 4475–4493 |
| schemas | `TeamAssignRequest` | 4495–4501 |
| schemas | `StudentGameResponse` | 4503–4566 |
| schemas | `StudentOddOneOutImageQuestion` | 4568–4589 |
| schemas | `MatchingStudentItem` | 4591–4616 |
| schemas | `MatchingStudentQuestion` | 4618–4674 |
| schemas | `StudentVisualClozeImageQuestion` | 4676–4721 |
| schemas | `InteractionBase` | 4723–4734 |
| schemas | `InteractionRequest` | 4736–4884 |
| schemas | `InteractionResult` | 4886–4923 |
| schemas | `LeaderboardParticipant` | 4925–4943 |
| schemas | `LeaderboardTeam` | 4945–4965 |
| schemas | `Leaderboard` | 4967–4979 |
| schemas | `MyResult` | 4981–5027 |
| schemas | `SharedGameInfo` | 5029–5039 |
| schemas | `PlayRequest` | 5041–5049 |
| schemas | `PlayResult` | 5051–5070 |
| schemas | `SessionListItem` | 5072–5090 |
| schemas | `SessionDetail` | 5092–5138 |
| schemas | `SessionResults` | 5140–5198 |
| schemas | `QuestionInsightDetail` | 5200–5239 |
| schemas | `ReviewNeeded` | 5241–5264 |
| schemas | `GameInsights` | 5266–5296 |
| schemas | `QuestionInsight` | 5298–5330 |
| schemas | `ParticipantInteraction` | 5332–5355 |
| schemas | `PageInfo` | 5357–5372 |
| schemas | `TeacherAccountStatus` | 5374–5376 |
| schemas | `AdminBudgetConfig` | 5378–5387 |
| schemas | `AdminTeacher` | 5388–5406 |
| schemas | `AdminCreateTeacherRequest` | 5408–5423 |
| schemas | `AuditResult` | 5425–5427 |
| schemas | `AuditLogEntry` | 5429–5452 |
| schemas | `ServiceName` | 5454–5456 |
| schemas | `ServiceUsage` | 5458–5489 |
| schemas | `UsageReport` | 5491–5521 |
| schemas | `SystemStatus` | 5523–5546 |
| schemas | `AiConfigInput` | 5548–5569 |
| schemas | `AiConfigVersion` | 5571–5596 |
| schemas | `BlockedWords` | 5598–5605 |
