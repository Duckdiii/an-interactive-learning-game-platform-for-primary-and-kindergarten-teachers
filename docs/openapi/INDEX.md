# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3327
- `components`: dòng 3328–5906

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
| GET | `/teacher/onboarding` | getTeacherOnboarding | implemented | 1552–1569 |
| POST | `/teacher/onboarding` | updateTeacherOnboarding | implemented | 1570–1598 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1601–1625 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1626–1660 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1661–1677 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1680–1706 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1707–1744 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1745–1760 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1768–1784 |
| GET | `/classrooms` | listClassrooms | implemented | 1787–1812 |
| POST | `/classrooms` | createClassroom | implemented | 1813–1846 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1855–1892 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1893–1909 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1918–1946 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1947–1990 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1995–2038 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 2048–2083 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 2086–2124 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2130–2161 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2167–2214 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2217–2260 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2265–2321 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2326–2371 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2376–2423 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2428–2488 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2493–2525 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2530–2557 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2562–2588 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2593–2631 |
| POST | `/feedback` | submitFeedback | implemented | 2634–2669 |
| GET | `/admin/feedback` | adminListFeedback | implemented | 2672–2708 |
| PUT | `/admin/feedback/{feedbackId}/status` | adminUpdateFeedbackStatus | implemented | 2711–2743 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2746–2791 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2792–2829 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2834–2852 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2853–2887 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2892–2915 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2920–2939 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2942–3004 |
| GET | `/admin/usage` | adminGetUsage | implemented | 3007–3061 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 3064–3089 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 3092–3116 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 3117–3152 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 3155–3188 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3191–3219 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3224–3254 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3259–3278 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3281–3297 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3298–3326 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3330–3336 |
| securitySchemes | `participantId` | 3337–3343 |
| securitySchemes | `refreshCookie` | 3344–3357 |
| parameters | `GameId` | 3360–3366 |
| parameters | `InsightsSessionType` | 3367–3373 |
| parameters | `InsightsFrom` | 3374–3381 |
| parameters | `InsightsTo` | 3382–3389 |
| parameters | `InsightsClassroom` | 3390–3396 |
| parameters | `Page` | 3397–3404 |
| parameters | `Size` | 3405–3412 |
| parameters | `TeacherId` | 3413–3419 |
| parameters | `VersionId` | 3420–3426 |
| parameters | `SessionId` | 3427–3433 |
| parameters | `ParticipantId` | 3434–3440 |
| parameters | `ShareCode` | 3441–3449 |
| parameters | `QuestionId` | 3450–3457 |
| headers | `RetryAfter` | 3460–3464 |
| headers | `SetRefreshCookie` | 3465–3470 |
| headers | `ClearRefreshCookie` | 3471–3474 |
| responses | `AuthSuccess` | 3477–3495 |
| responses | `ValidationError` | 3496–3503 |
| responses | `Unauthorized` | 3504–3511 |
| responses | `GameSuccess` | 3512–3517 |
| responses | `AdminTeacherSuccess` | 3518–3528 |
| responses | `TeacherStatusSuccess` | 3529–3546 |
| responses | `AiConfigVersionSuccess` | 3547–3557 |
| responses | `BlockedWordsSuccess` | 3558–3568 |
| responses | `SessionControlSuccess` | 3569–3586 |
| responses | `Forbidden` | 3587–3593 |
| responses | `NotFound` | 3594–3599 |
| responses | `Conflict` | 3600–3607 |
| responses | `UnprocessableContent` | 3608–3621 |
| responses | `AiTimeout` | 3622–3629 |
| responses | `ServiceUnavailable` | 3630–3641 |
| responses | `RateLimited` | 3642–3650 |
| responses | `InternalError` | 3651–3656 |
| schemas | `ErrorCode` | 3659–3700 |
| schemas | `ErrorBody` | 3702–3733 |
| schemas | `ErrorResponse` | 3735–3741 |
| schemas | `Password` | 3743–3750 |
| schemas | `Role` | 3752–3754 |
| schemas | `RegisterRequest` | 3756–3783 |
| schemas | `RegisterResult` | 3785–3794 |
| schemas | `LoginRequest` | 3796–3809 |
| schemas | `TeacherInfo` | 3811–3827 |
| schemas | `AuthData` | 3829–3841 |
| schemas | `Subject` | 3843–3845 |
| schemas | `GradeLevel` | 3847–3849 |
| schemas | `GameType` | 3851–3867 |
| schemas | `GameStatus` | 3869–3871 |
| schemas | `Voice` | 3873–3884 |
| schemas | `GenerateGameRequest` | 3886–3960 |
| schemas | `UnderstandGameRequest` | 3962–3979 |
| schemas | `ReviseGameRequest` | 3981–3995 |
| schemas | `ChatTurn` | 3997–4007 |
| schemas | `GameUnderstanding` | 4009–4061 |
| schemas | `GameUnderstandingResponse` | 4063–4092 |
| schemas | `GameUnderstandingResult` | 4094–4102 |
| schemas | `GameEnvelope` | 4104–4121 |
| schemas | `CpfGameEnvelope` | 4123–4128 |
| schemas | `Question` | 4130–4144 |
| schemas | `GameResponse` | 4146–4152 |
| schemas | `CpfGameResponse` | 4154–4173 |
| schemas | `DslGameResponse` | 4175–4256 |
| schemas | `GameResult` | 4258–4264 |
| schemas | `GameSummary` | 4266–4317 |
| schemas | `CurriculumReview` | 4319–4361 |
| schemas | `PublishResult` | 4363–4379 |
| schemas | `SessionType` | 4381–4386 |
| schemas | `SessionStatus` | 4388–4390 |
| schemas | `ParticipantStatus` | 4392–4397 |
| schemas | `InteractionStatus` | 4399–4401 |
| schemas | `GroupingStrategy` | 4403–4405 |
| schemas | `TeamInfo` | 4407–4420 |
| schemas | `TeamInput` | 4422–4430 |
| schemas | `CreateSessionRequest` | 4432–4460 |
| schemas | `ClassroomInput` | 4462–4480 |
| schemas | `Classroom` | 4482–4495 |
| schemas | `ClassroomStudent` | 4497–4509 |
| schemas | `ClassroomStudentsInput` | 4511–4528 |
| schemas | `ClassroomLearningProfile` | 4530–4544 |
| schemas | `FeedbackCategory` | 4546–4548 |
| schemas | `FeedbackStatus` | 4550–4552 |
| schemas | `FeedbackInput` | 4554–4566 |
| schemas | `FeedbackReceipt` | 4568–4573 |
| schemas | `FeedbackItem` | 4575–4586 |
| schemas | `FeedbackPage` | 4588–4599 |
| schemas | `TeacherProfileTeachingFields` | 4601–4614 |
| schemas | `TeacherOnboardingEnvelope` | 4616–4633 |
| schemas | `TeacherOnboardingUpdate` | 4635–4652 |
| schemas | `TeacherProfile` | 4654–4662 |
| schemas | `TeacherProfileUpdate` | 4664–4674 |
| schemas | `RememberSuggestion` | 4676–4680 |
| schemas | `SavedSuggestion` | 4682–4687 |
| schemas | `CreateSessionResult` | 4689–4713 |
| schemas | `SessionByCode` | 4715–4751 |
| schemas | `JoinRequest` | 4753–4773 |
| schemas | `JoinResult` | 4775–4793 |
| schemas | `TeamAssignRequest` | 4795–4801 |
| schemas | `StudentGameResponse` | 4803–4866 |
| schemas | `StudentOddOneOutImageQuestion` | 4868–4889 |
| schemas | `MatchingStudentItem` | 4891–4916 |
| schemas | `MatchingStudentQuestion` | 4918–4974 |
| schemas | `StudentVisualClozeImageQuestion` | 4976–5021 |
| schemas | `InteractionBase` | 5023–5034 |
| schemas | `InteractionRequest` | 5036–5184 |
| schemas | `InteractionResult` | 5186–5223 |
| schemas | `LeaderboardParticipant` | 5225–5243 |
| schemas | `LeaderboardTeam` | 5245–5265 |
| schemas | `Leaderboard` | 5267–5279 |
| schemas | `MyResult` | 5281–5327 |
| schemas | `SharedGameInfo` | 5329–5339 |
| schemas | `PlayRequest` | 5341–5349 |
| schemas | `PlayResult` | 5351–5370 |
| schemas | `SessionListItem` | 5372–5390 |
| schemas | `SessionDetail` | 5392–5438 |
| schemas | `SessionResults` | 5440–5498 |
| schemas | `QuestionInsightDetail` | 5500–5539 |
| schemas | `ReviewNeeded` | 5541–5564 |
| schemas | `GameInsights` | 5566–5596 |
| schemas | `QuestionInsight` | 5598–5630 |
| schemas | `ParticipantInteraction` | 5632–5655 |
| schemas | `PageInfo` | 5657–5672 |
| schemas | `TeacherAccountStatus` | 5674–5676 |
| schemas | `AdminBudgetConfig` | 5678–5687 |
| schemas | `AdminTeacher` | 5688–5706 |
| schemas | `AdminCreateTeacherRequest` | 5708–5723 |
| schemas | `AuditResult` | 5725–5727 |
| schemas | `AuditLogEntry` | 5729–5752 |
| schemas | `ServiceName` | 5754–5756 |
| schemas | `ServiceUsage` | 5758–5789 |
| schemas | `UsageReport` | 5791–5821 |
| schemas | `SystemStatus` | 5823–5846 |
| schemas | `AiConfigInput` | 5848–5869 |
| schemas | `AiConfigVersion` | 5871–5896 |
| schemas | `BlockedWords` | 5898–5905 |
