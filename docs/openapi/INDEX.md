# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3278
- `components`: dòng 3279–5819

## Operation

| Method | Path | operationId | x-status | Dòng |
|---|---|---|---|---|
| POST | `/auth/register` | register | implemented | 78–113 |
| POST | `/auth/login` | login | implemented | 116–164 |
| POST | `/auth/refresh` | refreshToken | implemented | 167–193 |
| POST | `/auth/logout` | logout | implemented | 196–213 |
| POST | `/auth/forgot-password` | forgotPassword | implemented | 216–268 |
| POST | `/auth/reset-password` | resetPassword | implemented | 271–302 |
| GET | `/catalog/noto` |  | implemented | 305–333 |
| POST | `/games/prepare` | prepareLessonIdea | implemented | 336–396 |
| POST | `/games/generate` | generateGame | extended-pending | 399–464 |
| POST | `/games/understand` | understandGameRequest | implemented | 467–509 |
| GET | `/games` | listGames | extended-pending | 512–552 |
| GET | `/games/{gameId}` | getGame | implemented | 557–574 |
| PUT | `/games/{gameId}` | updateGame | implemented | 575–630 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 631–651 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 656–697 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 702–727 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 732–792 |
| POST | `/games/{gameId}/unpublish` | unpublishGame | implemented | 797–823 |
| POST | `/games/{gameId}/duplicate` | duplicateGame | implemented | 828–850 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 855–906 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 911–950 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 955–989 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 995–1067 |
| POST | `/games/validate-text` | validateGameText | implemented | 1070–1126 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1129–1183 |
| POST | `/media/upload` | uploadMedia | implemented | 1186–1253 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1256–1287 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1292–1337 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1338–1379 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1384–1407 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1412–1432 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1437–1456 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1461–1483 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1488–1517 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1522–1549 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1552–1576 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1577–1611 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1612–1628 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1631–1657 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1658–1695 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1696–1711 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1719–1735 |
| GET | `/classrooms` | listClassrooms | implemented | 1738–1763 |
| POST | `/classrooms` | createClassroom | implemented | 1764–1797 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1806–1843 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1844–1860 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1869–1897 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1898–1941 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1946–1989 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1999–2034 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 2037–2075 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2081–2112 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2118–2165 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2168–2211 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2216–2272 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2277–2322 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2327–2374 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2379–2439 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2444–2476 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2481–2508 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2513–2539 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2544–2582 |
| POST | `/feedback` | submitFeedback | implemented | 2585–2620 |
| GET | `/admin/feedback` | adminListFeedback | implemented | 2623–2659 |
| PUT | `/admin/feedback/{feedbackId}/status` | adminUpdateFeedbackStatus | implemented | 2662–2694 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2697–2742 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2743–2780 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2785–2803 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2804–2838 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2843–2866 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2871–2890 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2893–2955 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2958–3012 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 3015–3040 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 3043–3067 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 3068–3103 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 3106–3139 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3142–3170 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3175–3205 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3210–3229 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3232–3248 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3249–3277 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3281–3287 |
| securitySchemes | `participantId` | 3288–3294 |
| securitySchemes | `refreshCookie` | 3295–3308 |
| parameters | `GameId` | 3311–3317 |
| parameters | `InsightsSessionType` | 3318–3324 |
| parameters | `InsightsFrom` | 3325–3332 |
| parameters | `InsightsTo` | 3333–3340 |
| parameters | `InsightsClassroom` | 3341–3347 |
| parameters | `Page` | 3348–3355 |
| parameters | `Size` | 3356–3363 |
| parameters | `TeacherId` | 3364–3370 |
| parameters | `VersionId` | 3371–3377 |
| parameters | `SessionId` | 3378–3384 |
| parameters | `ParticipantId` | 3385–3391 |
| parameters | `ShareCode` | 3392–3400 |
| parameters | `QuestionId` | 3401–3408 |
| headers | `RetryAfter` | 3411–3415 |
| headers | `SetRefreshCookie` | 3416–3421 |
| headers | `ClearRefreshCookie` | 3422–3425 |
| responses | `AuthSuccess` | 3428–3446 |
| responses | `ValidationError` | 3447–3454 |
| responses | `Unauthorized` | 3455–3462 |
| responses | `GameSuccess` | 3463–3468 |
| responses | `AdminTeacherSuccess` | 3469–3479 |
| responses | `TeacherStatusSuccess` | 3480–3497 |
| responses | `AiConfigVersionSuccess` | 3498–3508 |
| responses | `BlockedWordsSuccess` | 3509–3519 |
| responses | `SessionControlSuccess` | 3520–3537 |
| responses | `Forbidden` | 3538–3544 |
| responses | `NotFound` | 3545–3550 |
| responses | `Conflict` | 3551–3558 |
| responses | `UnprocessableContent` | 3559–3572 |
| responses | `AiTimeout` | 3573–3580 |
| responses | `ServiceUnavailable` | 3581–3592 |
| responses | `RateLimited` | 3593–3601 |
| responses | `InternalError` | 3602–3607 |
| schemas | `ErrorCode` | 3610–3651 |
| schemas | `ErrorBody` | 3653–3684 |
| schemas | `ErrorResponse` | 3686–3692 |
| schemas | `Password` | 3694–3701 |
| schemas | `Role` | 3703–3705 |
| schemas | `RegisterRequest` | 3707–3734 |
| schemas | `RegisterResult` | 3736–3745 |
| schemas | `LoginRequest` | 3747–3760 |
| schemas | `TeacherInfo` | 3762–3778 |
| schemas | `AuthData` | 3780–3792 |
| schemas | `Subject` | 3794–3796 |
| schemas | `GradeLevel` | 3798–3800 |
| schemas | `GameType` | 3802–3818 |
| schemas | `GameStatus` | 3820–3822 |
| schemas | `Voice` | 3824–3835 |
| schemas | `GenerateGameRequest` | 3837–3911 |
| schemas | `UnderstandGameRequest` | 3913–3930 |
| schemas | `ReviseGameRequest` | 3932–3946 |
| schemas | `ChatTurn` | 3948–3958 |
| schemas | `GameUnderstanding` | 3960–4012 |
| schemas | `GameUnderstandingResponse` | 4014–4043 |
| schemas | `GameUnderstandingResult` | 4045–4053 |
| schemas | `GameEnvelope` | 4055–4072 |
| schemas | `CpfGameEnvelope` | 4074–4079 |
| schemas | `Question` | 4081–4095 |
| schemas | `GameResponse` | 4097–4103 |
| schemas | `CpfGameResponse` | 4105–4124 |
| schemas | `DslGameResponse` | 4126–4207 |
| schemas | `GameResult` | 4209–4215 |
| schemas | `GameSummary` | 4217–4268 |
| schemas | `CurriculumReview` | 4270–4312 |
| schemas | `PublishResult` | 4314–4330 |
| schemas | `SessionType` | 4332–4337 |
| schemas | `SessionStatus` | 4339–4341 |
| schemas | `ParticipantStatus` | 4343–4348 |
| schemas | `InteractionStatus` | 4350–4352 |
| schemas | `GroupingStrategy` | 4354–4356 |
| schemas | `TeamInfo` | 4358–4371 |
| schemas | `TeamInput` | 4373–4381 |
| schemas | `CreateSessionRequest` | 4383–4411 |
| schemas | `ClassroomInput` | 4413–4431 |
| schemas | `Classroom` | 4433–4446 |
| schemas | `ClassroomStudent` | 4448–4460 |
| schemas | `ClassroomStudentsInput` | 4462–4479 |
| schemas | `ClassroomLearningProfile` | 4481–4495 |
| schemas | `FeedbackCategory` | 4497–4499 |
| schemas | `FeedbackStatus` | 4501–4503 |
| schemas | `FeedbackInput` | 4505–4517 |
| schemas | `FeedbackReceipt` | 4519–4524 |
| schemas | `FeedbackItem` | 4526–4537 |
| schemas | `FeedbackPage` | 4539–4550 |
| schemas | `TeacherProfileTeachingFields` | 4552–4565 |
| schemas | `TeacherProfile` | 4567–4575 |
| schemas | `TeacherProfileUpdate` | 4577–4587 |
| schemas | `RememberSuggestion` | 4589–4593 |
| schemas | `SavedSuggestion` | 4595–4600 |
| schemas | `CreateSessionResult` | 4602–4626 |
| schemas | `SessionByCode` | 4628–4664 |
| schemas | `JoinRequest` | 4666–4686 |
| schemas | `JoinResult` | 4688–4706 |
| schemas | `TeamAssignRequest` | 4708–4714 |
| schemas | `StudentGameResponse` | 4716–4779 |
| schemas | `StudentOddOneOutImageQuestion` | 4781–4802 |
| schemas | `MatchingStudentItem` | 4804–4829 |
| schemas | `MatchingStudentQuestion` | 4831–4887 |
| schemas | `StudentVisualClozeImageQuestion` | 4889–4934 |
| schemas | `InteractionBase` | 4936–4947 |
| schemas | `InteractionRequest` | 4949–5097 |
| schemas | `InteractionResult` | 5099–5136 |
| schemas | `LeaderboardParticipant` | 5138–5156 |
| schemas | `LeaderboardTeam` | 5158–5178 |
| schemas | `Leaderboard` | 5180–5192 |
| schemas | `MyResult` | 5194–5240 |
| schemas | `SharedGameInfo` | 5242–5252 |
| schemas | `PlayRequest` | 5254–5262 |
| schemas | `PlayResult` | 5264–5283 |
| schemas | `SessionListItem` | 5285–5303 |
| schemas | `SessionDetail` | 5305–5351 |
| schemas | `SessionResults` | 5353–5411 |
| schemas | `QuestionInsightDetail` | 5413–5452 |
| schemas | `ReviewNeeded` | 5454–5477 |
| schemas | `GameInsights` | 5479–5509 |
| schemas | `QuestionInsight` | 5511–5543 |
| schemas | `ParticipantInteraction` | 5545–5568 |
| schemas | `PageInfo` | 5570–5585 |
| schemas | `TeacherAccountStatus` | 5587–5589 |
| schemas | `AdminBudgetConfig` | 5591–5600 |
| schemas | `AdminTeacher` | 5601–5619 |
| schemas | `AdminCreateTeacherRequest` | 5621–5636 |
| schemas | `AuditResult` | 5638–5640 |
| schemas | `AuditLogEntry` | 5642–5665 |
| schemas | `ServiceName` | 5667–5669 |
| schemas | `ServiceUsage` | 5671–5702 |
| schemas | `UsageReport` | 5704–5734 |
| schemas | `SystemStatus` | 5736–5759 |
| schemas | `AiConfigInput` | 5761–5782 |
| schemas | `AiConfigVersion` | 5784–5809 |
| schemas | `BlockedWords` | 5811–5818 |
