# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3053
- `components`: dòng 3054–5489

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
| PUT | `/games/{gameId}` | updateGame | implemented | 565–612 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 613–633 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 638–676 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 681–706 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 711–761 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 766–817 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 822–861 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 866–900 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 906–978 |
| POST | `/games/validate-text` | validateGameText | implemented | 981–1037 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1040–1089 |
| POST | `/media/upload` | uploadMedia | implemented | 1092–1159 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1162–1193 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1198–1243 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1244–1285 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1290–1313 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1318–1338 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1343–1362 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1367–1387 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1392–1421 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1426–1453 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1456–1480 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1481–1515 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1516–1532 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1535–1561 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1562–1599 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1600–1615 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1623–1639 |
| GET | `/classrooms` | listClassrooms | implemented | 1642–1667 |
| POST | `/classrooms` | createClassroom | implemented | 1668–1701 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1710–1747 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1748–1764 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1773–1801 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1802–1845 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1850–1893 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1903–1938 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 1941–1979 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 1985–2016 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2022–2069 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2072–2107 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2112–2159 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2164–2209 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2214–2261 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2266–2326 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2331–2363 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2368–2395 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2400–2426 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2431–2469 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2472–2517 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2518–2555 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2560–2578 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2579–2613 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2618–2641 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2646–2665 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2668–2730 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2733–2787 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2790–2815 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2818–2842 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2843–2878 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2881–2914 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 2917–2945 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 2950–2980 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 2985–3004 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3007–3023 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3024–3052 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3056–3062 |
| securitySchemes | `participantId` | 3063–3069 |
| securitySchemes | `refreshCookie` | 3070–3083 |
| parameters | `GameId` | 3086–3092 |
| parameters | `InsightsSessionType` | 3093–3099 |
| parameters | `InsightsFrom` | 3100–3107 |
| parameters | `InsightsTo` | 3108–3115 |
| parameters | `InsightsClassroom` | 3116–3122 |
| parameters | `Page` | 3123–3130 |
| parameters | `Size` | 3131–3138 |
| parameters | `TeacherId` | 3139–3145 |
| parameters | `VersionId` | 3146–3152 |
| parameters | `SessionId` | 3153–3159 |
| parameters | `ParticipantId` | 3160–3166 |
| parameters | `ShareCode` | 3167–3175 |
| parameters | `QuestionId` | 3176–3183 |
| headers | `RetryAfter` | 3186–3190 |
| headers | `SetRefreshCookie` | 3191–3196 |
| headers | `ClearRefreshCookie` | 3197–3200 |
| responses | `AuthSuccess` | 3203–3221 |
| responses | `ValidationError` | 3222–3229 |
| responses | `Unauthorized` | 3230–3237 |
| responses | `GameSuccess` | 3238–3243 |
| responses | `AdminTeacherSuccess` | 3244–3254 |
| responses | `TeacherStatusSuccess` | 3255–3272 |
| responses | `AiConfigVersionSuccess` | 3273–3283 |
| responses | `BlockedWordsSuccess` | 3284–3294 |
| responses | `SessionControlSuccess` | 3295–3312 |
| responses | `Forbidden` | 3313–3319 |
| responses | `NotFound` | 3320–3325 |
| responses | `Conflict` | 3326–3333 |
| responses | `UnprocessableContent` | 3334–3347 |
| responses | `AiTimeout` | 3348–3355 |
| responses | `ServiceUnavailable` | 3356–3365 |
| responses | `RateLimited` | 3366–3374 |
| responses | `InternalError` | 3375–3380 |
| schemas | `ErrorCode` | 3383–3422 |
| schemas | `ErrorBody` | 3424–3455 |
| schemas | `ErrorResponse` | 3457–3463 |
| schemas | `Password` | 3465–3472 |
| schemas | `Role` | 3474–3476 |
| schemas | `RegisterRequest` | 3478–3503 |
| schemas | `RegisterResult` | 3505–3514 |
| schemas | `LoginRequest` | 3516–3529 |
| schemas | `TeacherInfo` | 3531–3547 |
| schemas | `AuthData` | 3549–3561 |
| schemas | `Subject` | 3563–3565 |
| schemas | `GradeLevel` | 3567–3569 |
| schemas | `GameType` | 3571–3587 |
| schemas | `GameStatus` | 3589–3591 |
| schemas | `Voice` | 3593–3604 |
| schemas | `GenerateGameRequest` | 3606–3680 |
| schemas | `UnderstandGameRequest` | 3682–3699 |
| schemas | `ReviseGameRequest` | 3701–3715 |
| schemas | `ChatTurn` | 3717–3727 |
| schemas | `GameUnderstanding` | 3729–3781 |
| schemas | `GameUnderstandingResponse` | 3783–3812 |
| schemas | `GameUnderstandingResult` | 3814–3822 |
| schemas | `GameEnvelope` | 3824–3841 |
| schemas | `CpfGameEnvelope` | 3843–3848 |
| schemas | `Question` | 3850–3864 |
| schemas | `GameResponse` | 3866–3872 |
| schemas | `CpfGameResponse` | 3874–3893 |
| schemas | `DslGameResponse` | 3895–3976 |
| schemas | `GameResult` | 3978–3984 |
| schemas | `GameSummary` | 3986–4023 |
| schemas | `CurriculumReview` | 4025–4067 |
| schemas | `PublishResult` | 4069–4085 |
| schemas | `SessionType` | 4087–4092 |
| schemas | `SessionStatus` | 4094–4096 |
| schemas | `ParticipantStatus` | 4098–4103 |
| schemas | `InteractionStatus` | 4105–4107 |
| schemas | `GroupingStrategy` | 4109–4111 |
| schemas | `TeamInfo` | 4113–4126 |
| schemas | `TeamInput` | 4128–4136 |
| schemas | `CreateSessionRequest` | 4138–4166 |
| schemas | `ClassroomInput` | 4168–4186 |
| schemas | `Classroom` | 4188–4201 |
| schemas | `ClassroomStudent` | 4203–4215 |
| schemas | `ClassroomStudentsInput` | 4217–4234 |
| schemas | `ClassroomLearningProfile` | 4236–4250 |
| schemas | `TeacherProfile` | 4252–4265 |
| schemas | `RememberSuggestion` | 4267–4271 |
| schemas | `SavedSuggestion` | 4273–4278 |
| schemas | `CreateSessionResult` | 4280–4304 |
| schemas | `SessionByCode` | 4306–4339 |
| schemas | `JoinRequest` | 4341–4361 |
| schemas | `JoinResult` | 4363–4381 |
| schemas | `TeamAssignRequest` | 4383–4389 |
| schemas | `StudentGameResponse` | 4391–4454 |
| schemas | `StudentOddOneOutImageQuestion` | 4456–4477 |
| schemas | `MatchingStudentItem` | 4479–4504 |
| schemas | `MatchingStudentQuestion` | 4506–4562 |
| schemas | `StudentVisualClozeImageQuestion` | 4564–4609 |
| schemas | `InteractionBase` | 4611–4622 |
| schemas | `InteractionRequest` | 4624–4772 |
| schemas | `InteractionResult` | 4774–4810 |
| schemas | `LeaderboardParticipant` | 4812–4829 |
| schemas | `LeaderboardTeam` | 4831–4851 |
| schemas | `Leaderboard` | 4853–4865 |
| schemas | `MyResult` | 4867–4912 |
| schemas | `SharedGameInfo` | 4914–4924 |
| schemas | `PlayRequest` | 4926–4934 |
| schemas | `PlayResult` | 4936–4955 |
| schemas | `SessionListItem` | 4957–4975 |
| schemas | `SessionDetail` | 4977–5022 |
| schemas | `SessionResults` | 5024–5081 |
| schemas | `QuestionInsightDetail` | 5083–5122 |
| schemas | `ReviewNeeded` | 5124–5147 |
| schemas | `GameInsights` | 5149–5179 |
| schemas | `QuestionInsight` | 5181–5213 |
| schemas | `ParticipantInteraction` | 5215–5238 |
| schemas | `PageInfo` | 5240–5255 |
| schemas | `TeacherAccountStatus` | 5257–5259 |
| schemas | `AdminBudgetConfig` | 5261–5270 |
| schemas | `AdminTeacher` | 5271–5289 |
| schemas | `AdminCreateTeacherRequest` | 5291–5306 |
| schemas | `AuditResult` | 5308–5310 |
| schemas | `AuditLogEntry` | 5312–5335 |
| schemas | `ServiceName` | 5337–5339 |
| schemas | `ServiceUsage` | 5341–5372 |
| schemas | `UsageReport` | 5374–5404 |
| schemas | `SystemStatus` | 5406–5429 |
| schemas | `AiConfigInput` | 5431–5452 |
| schemas | `AiConfigVersion` | 5454–5479 |
| schemas | `BlockedWords` | 5481–5488 |
