# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3330
- `components`: dòng 3331–5927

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
| POST | `/games/generate` | generateGame | implemented | 399–467 |
| POST | `/games/understand` | understandGameRequest | implemented | 470–512 |
| GET | `/games` | listGames | extended-pending | 515–555 |
| GET | `/games/{gameId}` | getGame | implemented | 560–577 |
| PUT | `/games/{gameId}` | updateGame | implemented | 578–633 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 634–654 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 659–700 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 705–730 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 735–795 |
| POST | `/games/{gameId}/unpublish` | unpublishGame | implemented | 800–826 |
| POST | `/games/{gameId}/duplicate` | duplicateGame | implemented | 831–853 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 858–909 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 914–953 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 958–992 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 998–1070 |
| POST | `/games/validate-text` | validateGameText | implemented | 1073–1129 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1132–1186 |
| POST | `/media/upload` | uploadMedia | implemented | 1189–1256 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1259–1290 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1295–1340 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1341–1382 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1387–1410 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1415–1435 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1440–1459 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1464–1486 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1491–1520 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1525–1552 |
| GET | `/teacher/onboarding` | getTeacherOnboarding | implemented | 1555–1572 |
| POST | `/teacher/onboarding` | updateTeacherOnboarding | implemented | 1573–1601 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1604–1628 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1629–1663 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1664–1680 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1683–1709 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1710–1747 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1748–1763 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1771–1787 |
| GET | `/classrooms` | listClassrooms | implemented | 1790–1815 |
| POST | `/classrooms` | createClassroom | implemented | 1816–1849 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1858–1895 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1896–1912 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1921–1949 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1950–1993 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1998–2041 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 2051–2086 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 2089–2127 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2133–2164 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2170–2217 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2220–2263 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2268–2324 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2329–2374 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2379–2426 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2431–2491 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2496–2528 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2533–2560 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2565–2591 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2596–2634 |
| POST | `/feedback` | submitFeedback | implemented | 2637–2672 |
| GET | `/admin/feedback` | adminListFeedback | implemented | 2675–2711 |
| PUT | `/admin/feedback/{feedbackId}/status` | adminUpdateFeedbackStatus | implemented | 2714–2746 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2749–2794 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2795–2832 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2837–2855 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2856–2890 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2895–2918 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2923–2942 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2945–3007 |
| GET | `/admin/usage` | adminGetUsage | implemented | 3010–3064 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 3067–3092 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 3095–3119 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 3120–3155 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 3158–3191 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3194–3222 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3227–3257 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3262–3281 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3284–3300 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3301–3329 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3333–3339 |
| securitySchemes | `participantId` | 3340–3346 |
| securitySchemes | `refreshCookie` | 3347–3360 |
| parameters | `GameId` | 3363–3369 |
| parameters | `InsightsSessionType` | 3370–3376 |
| parameters | `InsightsFrom` | 3377–3384 |
| parameters | `InsightsTo` | 3385–3392 |
| parameters | `InsightsClassroom` | 3393–3399 |
| parameters | `Page` | 3400–3407 |
| parameters | `Size` | 3408–3415 |
| parameters | `TeacherId` | 3416–3422 |
| parameters | `VersionId` | 3423–3429 |
| parameters | `SessionId` | 3430–3436 |
| parameters | `ParticipantId` | 3437–3443 |
| parameters | `ShareCode` | 3444–3452 |
| parameters | `QuestionId` | 3453–3460 |
| headers | `RetryAfter` | 3463–3467 |
| headers | `SetRefreshCookie` | 3468–3473 |
| headers | `ClearRefreshCookie` | 3474–3477 |
| responses | `AuthSuccess` | 3480–3498 |
| responses | `ValidationError` | 3499–3506 |
| responses | `Unauthorized` | 3507–3514 |
| responses | `GameSuccess` | 3515–3520 |
| responses | `AdminTeacherSuccess` | 3521–3531 |
| responses | `TeacherStatusSuccess` | 3532–3549 |
| responses | `AiConfigVersionSuccess` | 3550–3560 |
| responses | `BlockedWordsSuccess` | 3561–3571 |
| responses | `SessionControlSuccess` | 3572–3589 |
| responses | `Forbidden` | 3590–3596 |
| responses | `NotFound` | 3597–3602 |
| responses | `Conflict` | 3603–3610 |
| responses | `UnprocessableContent` | 3611–3624 |
| responses | `AiTimeout` | 3625–3632 |
| responses | `ServiceUnavailable` | 3633–3644 |
| responses | `RateLimited` | 3645–3653 |
| responses | `InternalError` | 3654–3659 |
| schemas | `ErrorCode` | 3662–3703 |
| schemas | `ErrorBody` | 3705–3736 |
| schemas | `ErrorResponse` | 3738–3744 |
| schemas | `Password` | 3746–3753 |
| schemas | `Role` | 3755–3757 |
| schemas | `RegisterRequest` | 3759–3786 |
| schemas | `RegisterResult` | 3788–3797 |
| schemas | `LoginRequest` | 3799–3812 |
| schemas | `TeacherInfo` | 3814–3830 |
| schemas | `AuthData` | 3832–3844 |
| schemas | `Subject` | 3846–3848 |
| schemas | `GradeLevel` | 3850–3852 |
| schemas | `GameType` | 3854–3870 |
| schemas | `GameStatus` | 3872–3874 |
| schemas | `Voice` | 3876–3887 |
| schemas | `GenerateGameRequest` | 3889–3963 |
| schemas | `UnderstandGameRequest` | 3965–3982 |
| schemas | `ReviseGameRequest` | 3984–3998 |
| schemas | `ChatTurn` | 4000–4010 |
| schemas | `GameUnderstanding` | 4012–4064 |
| schemas | `GameUnderstandingResponse` | 4066–4095 |
| schemas | `GameUnderstandingResult` | 4097–4105 |
| schemas | `GameEnvelope` | 4107–4124 |
| schemas | `CpfGameEnvelope` | 4126–4131 |
| schemas | `Question` | 4133–4147 |
| schemas | `GameResponse` | 4149–4155 |
| schemas | `CpfGameResponse` | 4157–4176 |
| schemas | `DslGameResponse` | 4178–4259 |
| schemas | `GameResult` | 4261–4267 |
| schemas | `GameSummary` | 4269–4320 |
| schemas | `CurriculumReview` | 4322–4364 |
| schemas | `PublishResult` | 4366–4382 |
| schemas | `SessionType` | 4384–4389 |
| schemas | `SessionStatus` | 4391–4393 |
| schemas | `ParticipantStatus` | 4395–4400 |
| schemas | `InteractionStatus` | 4402–4404 |
| schemas | `GroupingStrategy` | 4406–4408 |
| schemas | `TeamInfo` | 4410–4423 |
| schemas | `TeamInput` | 4425–4433 |
| schemas | `CreateSessionRequest` | 4435–4463 |
| schemas | `ClassroomInput` | 4465–4483 |
| schemas | `Classroom` | 4485–4498 |
| schemas | `ClassroomStudent` | 4500–4512 |
| schemas | `ClassroomStudentsInput` | 4514–4531 |
| schemas | `ClassroomLearningProfile` | 4533–4547 |
| schemas | `FeedbackCategory` | 4549–4551 |
| schemas | `FeedbackStatus` | 4553–4555 |
| schemas | `FeedbackInput` | 4557–4569 |
| schemas | `FeedbackReceipt` | 4571–4576 |
| schemas | `FeedbackItem` | 4578–4589 |
| schemas | `FeedbackPage` | 4591–4602 |
| schemas | `TeacherProfileTeachingFields` | 4604–4617 |
| schemas | `TeacherOnboardingEnvelope` | 4619–4636 |
| schemas | `TeacherOnboardingUpdate` | 4638–4655 |
| schemas | `TeacherProfile` | 4657–4673 |
| schemas | `TeacherProfileUpdate` | 4675–4695 |
| schemas | `RememberSuggestion` | 4697–4701 |
| schemas | `SavedSuggestion` | 4703–4708 |
| schemas | `CreateSessionResult` | 4710–4734 |
| schemas | `SessionByCode` | 4736–4772 |
| schemas | `JoinRequest` | 4774–4794 |
| schemas | `JoinResult` | 4796–4814 |
| schemas | `TeamAssignRequest` | 4816–4822 |
| schemas | `StudentGameResponse` | 4824–4887 |
| schemas | `StudentOddOneOutImageQuestion` | 4889–4910 |
| schemas | `MatchingStudentItem` | 4912–4937 |
| schemas | `MatchingStudentQuestion` | 4939–4995 |
| schemas | `StudentVisualClozeImageQuestion` | 4997–5042 |
| schemas | `InteractionBase` | 5044–5055 |
| schemas | `InteractionRequest` | 5057–5205 |
| schemas | `InteractionResult` | 5207–5244 |
| schemas | `LeaderboardParticipant` | 5246–5264 |
| schemas | `LeaderboardTeam` | 5266–5286 |
| schemas | `Leaderboard` | 5288–5300 |
| schemas | `MyResult` | 5302–5348 |
| schemas | `SharedGameInfo` | 5350–5360 |
| schemas | `PlayRequest` | 5362–5370 |
| schemas | `PlayResult` | 5372–5391 |
| schemas | `SessionListItem` | 5393–5411 |
| schemas | `SessionDetail` | 5413–5459 |
| schemas | `SessionResults` | 5461–5519 |
| schemas | `QuestionInsightDetail` | 5521–5560 |
| schemas | `ReviewNeeded` | 5562–5585 |
| schemas | `GameInsights` | 5587–5617 |
| schemas | `QuestionInsight` | 5619–5651 |
| schemas | `ParticipantInteraction` | 5653–5676 |
| schemas | `PageInfo` | 5678–5693 |
| schemas | `TeacherAccountStatus` | 5695–5697 |
| schemas | `AdminBudgetConfig` | 5699–5708 |
| schemas | `AdminTeacher` | 5709–5727 |
| schemas | `AdminCreateTeacherRequest` | 5729–5744 |
| schemas | `AuditResult` | 5746–5748 |
| schemas | `AuditLogEntry` | 5750–5773 |
| schemas | `ServiceName` | 5775–5777 |
| schemas | `ServiceUsage` | 5779–5810 |
| schemas | `UsageReport` | 5812–5842 |
| schemas | `SystemStatus` | 5844–5867 |
| schemas | `AiConfigInput` | 5869–5890 |
| schemas | `AiConfigVersion` | 5892–5917 |
| schemas | `BlockedWords` | 5919–5926 |
