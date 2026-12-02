# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3077
- `components`: dòng 3078–5517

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
| POST | `/games/understand` | understandGameRequest | implemented | 462–504 |
| GET | `/games` | listGames | extended-pending | 507–545 |
| GET | `/games/{gameId}` | getGame | implemented | 550–567 |
| PUT | `/games/{gameId}` | updateGame | implemented | 568–623 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 624–644 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 649–690 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 695–720 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 725–785 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 790–841 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 846–885 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 890–924 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 930–1002 |
| POST | `/games/validate-text` | validateGameText | implemented | 1005–1061 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1064–1113 |
| POST | `/media/upload` | uploadMedia | implemented | 1116–1183 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1186–1217 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1222–1267 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1268–1309 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1314–1337 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1342–1362 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1367–1386 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1391–1411 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1416–1445 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1450–1477 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1480–1504 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1505–1539 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1540–1556 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1559–1585 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1586–1623 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1624–1639 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1647–1663 |
| GET | `/classrooms` | listClassrooms | implemented | 1666–1691 |
| POST | `/classrooms` | createClassroom | implemented | 1692–1725 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1734–1771 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1772–1788 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1797–1825 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1826–1869 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1874–1917 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1927–1962 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 1965–2003 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2009–2040 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2046–2093 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2096–2131 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2136–2183 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2188–2233 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2238–2285 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2290–2350 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2355–2387 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2392–2419 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2424–2450 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2455–2493 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2496–2541 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2542–2579 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2584–2602 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2603–2637 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2642–2665 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2670–2689 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2692–2754 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2757–2811 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2814–2839 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2842–2866 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2867–2902 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2905–2938 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 2941–2969 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 2974–3004 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3009–3028 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3031–3047 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3048–3076 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3080–3086 |
| securitySchemes | `participantId` | 3087–3093 |
| securitySchemes | `refreshCookie` | 3094–3107 |
| parameters | `GameId` | 3110–3116 |
| parameters | `InsightsSessionType` | 3117–3123 |
| parameters | `InsightsFrom` | 3124–3131 |
| parameters | `InsightsTo` | 3132–3139 |
| parameters | `InsightsClassroom` | 3140–3146 |
| parameters | `Page` | 3147–3154 |
| parameters | `Size` | 3155–3162 |
| parameters | `TeacherId` | 3163–3169 |
| parameters | `VersionId` | 3170–3176 |
| parameters | `SessionId` | 3177–3183 |
| parameters | `ParticipantId` | 3184–3190 |
| parameters | `ShareCode` | 3191–3199 |
| parameters | `QuestionId` | 3200–3207 |
| headers | `RetryAfter` | 3210–3214 |
| headers | `SetRefreshCookie` | 3215–3220 |
| headers | `ClearRefreshCookie` | 3221–3224 |
| responses | `AuthSuccess` | 3227–3245 |
| responses | `ValidationError` | 3246–3253 |
| responses | `Unauthorized` | 3254–3261 |
| responses | `GameSuccess` | 3262–3267 |
| responses | `AdminTeacherSuccess` | 3268–3278 |
| responses | `TeacherStatusSuccess` | 3279–3296 |
| responses | `AiConfigVersionSuccess` | 3297–3307 |
| responses | `BlockedWordsSuccess` | 3308–3318 |
| responses | `SessionControlSuccess` | 3319–3336 |
| responses | `Forbidden` | 3337–3343 |
| responses | `NotFound` | 3344–3349 |
| responses | `Conflict` | 3350–3357 |
| responses | `UnprocessableContent` | 3358–3371 |
| responses | `AiTimeout` | 3372–3379 |
| responses | `ServiceUnavailable` | 3380–3391 |
| responses | `RateLimited` | 3392–3400 |
| responses | `InternalError` | 3401–3406 |
| schemas | `ErrorCode` | 3409–3450 |
| schemas | `ErrorBody` | 3452–3483 |
| schemas | `ErrorResponse` | 3485–3491 |
| schemas | `Password` | 3493–3500 |
| schemas | `Role` | 3502–3504 |
| schemas | `RegisterRequest` | 3506–3531 |
| schemas | `RegisterResult` | 3533–3542 |
| schemas | `LoginRequest` | 3544–3557 |
| schemas | `TeacherInfo` | 3559–3575 |
| schemas | `AuthData` | 3577–3589 |
| schemas | `Subject` | 3591–3593 |
| schemas | `GradeLevel` | 3595–3597 |
| schemas | `GameType` | 3599–3615 |
| schemas | `GameStatus` | 3617–3619 |
| schemas | `Voice` | 3621–3632 |
| schemas | `GenerateGameRequest` | 3634–3708 |
| schemas | `UnderstandGameRequest` | 3710–3727 |
| schemas | `ReviseGameRequest` | 3729–3743 |
| schemas | `ChatTurn` | 3745–3755 |
| schemas | `GameUnderstanding` | 3757–3809 |
| schemas | `GameUnderstandingResponse` | 3811–3840 |
| schemas | `GameUnderstandingResult` | 3842–3850 |
| schemas | `GameEnvelope` | 3852–3869 |
| schemas | `CpfGameEnvelope` | 3871–3876 |
| schemas | `Question` | 3878–3892 |
| schemas | `GameResponse` | 3894–3900 |
| schemas | `CpfGameResponse` | 3902–3921 |
| schemas | `DslGameResponse` | 3923–4004 |
| schemas | `GameResult` | 4006–4012 |
| schemas | `GameSummary` | 4014–4051 |
| schemas | `CurriculumReview` | 4053–4095 |
| schemas | `PublishResult` | 4097–4113 |
| schemas | `SessionType` | 4115–4120 |
| schemas | `SessionStatus` | 4122–4124 |
| schemas | `ParticipantStatus` | 4126–4131 |
| schemas | `InteractionStatus` | 4133–4135 |
| schemas | `GroupingStrategy` | 4137–4139 |
| schemas | `TeamInfo` | 4141–4154 |
| schemas | `TeamInput` | 4156–4164 |
| schemas | `CreateSessionRequest` | 4166–4194 |
| schemas | `ClassroomInput` | 4196–4214 |
| schemas | `Classroom` | 4216–4229 |
| schemas | `ClassroomStudent` | 4231–4243 |
| schemas | `ClassroomStudentsInput` | 4245–4262 |
| schemas | `ClassroomLearningProfile` | 4264–4278 |
| schemas | `TeacherProfile` | 4280–4293 |
| schemas | `RememberSuggestion` | 4295–4299 |
| schemas | `SavedSuggestion` | 4301–4306 |
| schemas | `CreateSessionResult` | 4308–4332 |
| schemas | `SessionByCode` | 4334–4367 |
| schemas | `JoinRequest` | 4369–4389 |
| schemas | `JoinResult` | 4391–4409 |
| schemas | `TeamAssignRequest` | 4411–4417 |
| schemas | `StudentGameResponse` | 4419–4482 |
| schemas | `StudentOddOneOutImageQuestion` | 4484–4505 |
| schemas | `MatchingStudentItem` | 4507–4532 |
| schemas | `MatchingStudentQuestion` | 4534–4590 |
| schemas | `StudentVisualClozeImageQuestion` | 4592–4637 |
| schemas | `InteractionBase` | 4639–4650 |
| schemas | `InteractionRequest` | 4652–4800 |
| schemas | `InteractionResult` | 4802–4838 |
| schemas | `LeaderboardParticipant` | 4840–4857 |
| schemas | `LeaderboardTeam` | 4859–4879 |
| schemas | `Leaderboard` | 4881–4893 |
| schemas | `MyResult` | 4895–4940 |
| schemas | `SharedGameInfo` | 4942–4952 |
| schemas | `PlayRequest` | 4954–4962 |
| schemas | `PlayResult` | 4964–4983 |
| schemas | `SessionListItem` | 4985–5003 |
| schemas | `SessionDetail` | 5005–5050 |
| schemas | `SessionResults` | 5052–5109 |
| schemas | `QuestionInsightDetail` | 5111–5150 |
| schemas | `ReviewNeeded` | 5152–5175 |
| schemas | `GameInsights` | 5177–5207 |
| schemas | `QuestionInsight` | 5209–5241 |
| schemas | `ParticipantInteraction` | 5243–5266 |
| schemas | `PageInfo` | 5268–5283 |
| schemas | `TeacherAccountStatus` | 5285–5287 |
| schemas | `AdminBudgetConfig` | 5289–5298 |
| schemas | `AdminTeacher` | 5299–5317 |
| schemas | `AdminCreateTeacherRequest` | 5319–5334 |
| schemas | `AuditResult` | 5336–5338 |
| schemas | `AuditLogEntry` | 5340–5363 |
| schemas | `ServiceName` | 5365–5367 |
| schemas | `ServiceUsage` | 5369–5400 |
| schemas | `UsageReport` | 5402–5432 |
| schemas | `SystemStatus` | 5434–5457 |
| schemas | `AiConfigInput` | 5459–5480 |
| schemas | `AiConfigVersion` | 5482–5507 |
| schemas | `BlockedWords` | 5509–5516 |
