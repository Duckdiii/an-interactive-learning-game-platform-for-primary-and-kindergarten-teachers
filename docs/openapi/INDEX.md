# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3164
- `components`: dòng 3165–5626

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
| GET | `/admin/teachers` | adminListTeachers | implemented | 2583–2628 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2629–2666 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2671–2689 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2690–2724 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2729–2752 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2757–2776 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2779–2841 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2844–2898 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2901–2926 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2929–2953 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2954–2989 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2992–3025 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3028–3056 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3061–3091 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3096–3115 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3118–3134 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3135–3163 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3167–3173 |
| securitySchemes | `participantId` | 3174–3180 |
| securitySchemes | `refreshCookie` | 3181–3194 |
| parameters | `GameId` | 3197–3203 |
| parameters | `InsightsSessionType` | 3204–3210 |
| parameters | `InsightsFrom` | 3211–3218 |
| parameters | `InsightsTo` | 3219–3226 |
| parameters | `InsightsClassroom` | 3227–3233 |
| parameters | `Page` | 3234–3241 |
| parameters | `Size` | 3242–3249 |
| parameters | `TeacherId` | 3250–3256 |
| parameters | `VersionId` | 3257–3263 |
| parameters | `SessionId` | 3264–3270 |
| parameters | `ParticipantId` | 3271–3277 |
| parameters | `ShareCode` | 3278–3286 |
| parameters | `QuestionId` | 3287–3294 |
| headers | `RetryAfter` | 3297–3301 |
| headers | `SetRefreshCookie` | 3302–3307 |
| headers | `ClearRefreshCookie` | 3308–3311 |
| responses | `AuthSuccess` | 3314–3332 |
| responses | `ValidationError` | 3333–3340 |
| responses | `Unauthorized` | 3341–3348 |
| responses | `GameSuccess` | 3349–3354 |
| responses | `AdminTeacherSuccess` | 3355–3365 |
| responses | `TeacherStatusSuccess` | 3366–3383 |
| responses | `AiConfigVersionSuccess` | 3384–3394 |
| responses | `BlockedWordsSuccess` | 3395–3405 |
| responses | `SessionControlSuccess` | 3406–3423 |
| responses | `Forbidden` | 3424–3430 |
| responses | `NotFound` | 3431–3436 |
| responses | `Conflict` | 3437–3444 |
| responses | `UnprocessableContent` | 3445–3458 |
| responses | `AiTimeout` | 3459–3466 |
| responses | `ServiceUnavailable` | 3467–3478 |
| responses | `RateLimited` | 3479–3487 |
| responses | `InternalError` | 3488–3493 |
| schemas | `ErrorCode` | 3496–3537 |
| schemas | `ErrorBody` | 3539–3570 |
| schemas | `ErrorResponse` | 3572–3578 |
| schemas | `Password` | 3580–3587 |
| schemas | `Role` | 3589–3591 |
| schemas | `RegisterRequest` | 3593–3618 |
| schemas | `RegisterResult` | 3620–3629 |
| schemas | `LoginRequest` | 3631–3644 |
| schemas | `TeacherInfo` | 3646–3662 |
| schemas | `AuthData` | 3664–3676 |
| schemas | `Subject` | 3678–3680 |
| schemas | `GradeLevel` | 3682–3684 |
| schemas | `GameType` | 3686–3702 |
| schemas | `GameStatus` | 3704–3706 |
| schemas | `Voice` | 3708–3719 |
| schemas | `GenerateGameRequest` | 3721–3795 |
| schemas | `UnderstandGameRequest` | 3797–3814 |
| schemas | `ReviseGameRequest` | 3816–3830 |
| schemas | `ChatTurn` | 3832–3842 |
| schemas | `GameUnderstanding` | 3844–3896 |
| schemas | `GameUnderstandingResponse` | 3898–3927 |
| schemas | `GameUnderstandingResult` | 3929–3937 |
| schemas | `GameEnvelope` | 3939–3956 |
| schemas | `CpfGameEnvelope` | 3958–3963 |
| schemas | `Question` | 3965–3979 |
| schemas | `GameResponse` | 3981–3987 |
| schemas | `CpfGameResponse` | 3989–4008 |
| schemas | `DslGameResponse` | 4010–4091 |
| schemas | `GameResult` | 4093–4099 |
| schemas | `GameSummary` | 4101–4152 |
| schemas | `CurriculumReview` | 4154–4196 |
| schemas | `PublishResult` | 4198–4214 |
| schemas | `SessionType` | 4216–4221 |
| schemas | `SessionStatus` | 4223–4225 |
| schemas | `ParticipantStatus` | 4227–4232 |
| schemas | `InteractionStatus` | 4234–4236 |
| schemas | `GroupingStrategy` | 4238–4240 |
| schemas | `TeamInfo` | 4242–4255 |
| schemas | `TeamInput` | 4257–4265 |
| schemas | `CreateSessionRequest` | 4267–4295 |
| schemas | `ClassroomInput` | 4297–4315 |
| schemas | `Classroom` | 4317–4330 |
| schemas | `ClassroomStudent` | 4332–4344 |
| schemas | `ClassroomStudentsInput` | 4346–4363 |
| schemas | `ClassroomLearningProfile` | 4365–4379 |
| schemas | `TeacherProfile` | 4381–4394 |
| schemas | `RememberSuggestion` | 4396–4400 |
| schemas | `SavedSuggestion` | 4402–4407 |
| schemas | `CreateSessionResult` | 4409–4433 |
| schemas | `SessionByCode` | 4435–4471 |
| schemas | `JoinRequest` | 4473–4493 |
| schemas | `JoinResult` | 4495–4513 |
| schemas | `TeamAssignRequest` | 4515–4521 |
| schemas | `StudentGameResponse` | 4523–4586 |
| schemas | `StudentOddOneOutImageQuestion` | 4588–4609 |
| schemas | `MatchingStudentItem` | 4611–4636 |
| schemas | `MatchingStudentQuestion` | 4638–4694 |
| schemas | `StudentVisualClozeImageQuestion` | 4696–4741 |
| schemas | `InteractionBase` | 4743–4754 |
| schemas | `InteractionRequest` | 4756–4904 |
| schemas | `InteractionResult` | 4906–4943 |
| schemas | `LeaderboardParticipant` | 4945–4963 |
| schemas | `LeaderboardTeam` | 4965–4985 |
| schemas | `Leaderboard` | 4987–4999 |
| schemas | `MyResult` | 5001–5047 |
| schemas | `SharedGameInfo` | 5049–5059 |
| schemas | `PlayRequest` | 5061–5069 |
| schemas | `PlayResult` | 5071–5090 |
| schemas | `SessionListItem` | 5092–5110 |
| schemas | `SessionDetail` | 5112–5158 |
| schemas | `SessionResults` | 5160–5218 |
| schemas | `QuestionInsightDetail` | 5220–5259 |
| schemas | `ReviewNeeded` | 5261–5284 |
| schemas | `GameInsights` | 5286–5316 |
| schemas | `QuestionInsight` | 5318–5350 |
| schemas | `ParticipantInteraction` | 5352–5375 |
| schemas | `PageInfo` | 5377–5392 |
| schemas | `TeacherAccountStatus` | 5394–5396 |
| schemas | `AdminBudgetConfig` | 5398–5407 |
| schemas | `AdminTeacher` | 5408–5426 |
| schemas | `AdminCreateTeacherRequest` | 5428–5443 |
| schemas | `AuditResult` | 5445–5447 |
| schemas | `AuditLogEntry` | 5449–5472 |
| schemas | `ServiceName` | 5474–5476 |
| schemas | `ServiceUsage` | 5478–5509 |
| schemas | `UsageReport` | 5511–5541 |
| schemas | `SystemStatus` | 5543–5566 |
| schemas | `AiConfigInput` | 5568–5589 |
| schemas | `AiConfigVersion` | 5591–5616 |
| schemas | `BlockedWords` | 5618–5625 |
