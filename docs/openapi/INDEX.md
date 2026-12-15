# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3365
- `components`: dòng 3366–5962

## Operation

| Method | Path | operationId | x-status | Dòng |
|---|---|---|---|---|
| POST | `/auth/register` | register | implemented | 78–113 |
| POST | `/auth/login` | login | implemented | 116–164 |
| POST | `/auth/refresh` | refreshToken | implemented | 167–193 |
| POST | `/auth/logout` | logout | implemented | 196–213 |
| POST | `/auth/forgot-password` | forgotPassword | implemented | 216–268 |
| POST | `/auth/reset-password` | resetPassword | implemented | 271–302 |
| POST | `/auth/reset-password/validate` | validatePasswordResetToken | implemented | 305–337 |
| GET | `/catalog/noto` |  | implemented | 340–368 |
| POST | `/games/prepare` | prepareLessonIdea | implemented | 371–431 |
| POST | `/games/generate` | generateGame | implemented | 434–502 |
| POST | `/games/understand` | understandGameRequest | implemented | 505–547 |
| GET | `/games` | listGames | extended-pending | 550–590 |
| GET | `/games/{gameId}` | getGame | implemented | 595–612 |
| PUT | `/games/{gameId}` | updateGame | implemented | 613–668 |
| DELETE | `/games/{gameId}` | deleteGame | extended-pending | 669–689 |
| POST | `/games/{gameId}/narration/preview` | previewGameNarration | implemented | 694–735 |
| POST | `/games/{gameId}/narration/feedback` | getNarrationFeedback | implemented | 740–765 |
| POST | `/games/{gameId}/publish` | publishGame | implemented | 770–830 |
| POST | `/games/{gameId}/unpublish` | unpublishGame | implemented | 835–861 |
| POST | `/games/{gameId}/duplicate` | duplicateGame | implemented | 866–888 |
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 893–944 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 949–988 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 993–1027 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 1033–1105 |
| POST | `/games/validate-text` | validateGameText | implemented | 1108–1164 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1167–1221 |
| POST | `/media/upload` | uploadMedia | implemented | 1224–1291 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1294–1325 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1330–1375 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1376–1417 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1422–1445 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1450–1470 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1475–1494 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1499–1521 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1526–1555 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1560–1587 |
| GET | `/teacher/onboarding` | getTeacherOnboarding | implemented | 1590–1607 |
| POST | `/teacher/onboarding` | updateTeacherOnboarding | implemented | 1608–1636 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1639–1663 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1664–1698 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1699–1715 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1718–1744 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1745–1782 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1783–1798 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1806–1822 |
| GET | `/classrooms` | listClassrooms | implemented | 1825–1850 |
| POST | `/classrooms` | createClassroom | implemented | 1851–1884 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1893–1930 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1931–1947 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1956–1984 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1985–2028 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 2033–2076 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 2086–2121 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 2124–2162 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2168–2199 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2205–2252 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2255–2298 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2303–2359 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2364–2409 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2414–2461 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2466–2526 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2531–2563 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2568–2595 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2600–2626 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2631–2669 |
| POST | `/feedback` | submitFeedback | implemented | 2672–2707 |
| GET | `/admin/feedback` | adminListFeedback | implemented | 2710–2746 |
| PUT | `/admin/feedback/{feedbackId}/status` | adminUpdateFeedbackStatus | implemented | 2749–2781 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2784–2829 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2830–2867 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2872–2890 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2891–2925 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2930–2953 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2958–2977 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2980–3042 |
| GET | `/admin/usage` | adminGetUsage | implemented | 3045–3099 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 3102–3127 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 3130–3154 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 3155–3190 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 3193–3226 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3229–3257 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3262–3292 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3297–3316 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3319–3335 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3336–3364 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3368–3374 |
| securitySchemes | `participantId` | 3375–3381 |
| securitySchemes | `refreshCookie` | 3382–3395 |
| parameters | `GameId` | 3398–3404 |
| parameters | `InsightsSessionType` | 3405–3411 |
| parameters | `InsightsFrom` | 3412–3419 |
| parameters | `InsightsTo` | 3420–3427 |
| parameters | `InsightsClassroom` | 3428–3434 |
| parameters | `Page` | 3435–3442 |
| parameters | `Size` | 3443–3450 |
| parameters | `TeacherId` | 3451–3457 |
| parameters | `VersionId` | 3458–3464 |
| parameters | `SessionId` | 3465–3471 |
| parameters | `ParticipantId` | 3472–3478 |
| parameters | `ShareCode` | 3479–3487 |
| parameters | `QuestionId` | 3488–3495 |
| headers | `RetryAfter` | 3498–3502 |
| headers | `SetRefreshCookie` | 3503–3508 |
| headers | `ClearRefreshCookie` | 3509–3512 |
| responses | `AuthSuccess` | 3515–3533 |
| responses | `ValidationError` | 3534–3541 |
| responses | `Unauthorized` | 3542–3549 |
| responses | `GameSuccess` | 3550–3555 |
| responses | `AdminTeacherSuccess` | 3556–3566 |
| responses | `TeacherStatusSuccess` | 3567–3584 |
| responses | `AiConfigVersionSuccess` | 3585–3595 |
| responses | `BlockedWordsSuccess` | 3596–3606 |
| responses | `SessionControlSuccess` | 3607–3624 |
| responses | `Forbidden` | 3625–3631 |
| responses | `NotFound` | 3632–3637 |
| responses | `Conflict` | 3638–3645 |
| responses | `UnprocessableContent` | 3646–3659 |
| responses | `AiTimeout` | 3660–3667 |
| responses | `ServiceUnavailable` | 3668–3679 |
| responses | `RateLimited` | 3680–3688 |
| responses | `InternalError` | 3689–3694 |
| schemas | `ErrorCode` | 3697–3738 |
| schemas | `ErrorBody` | 3740–3771 |
| schemas | `ErrorResponse` | 3773–3779 |
| schemas | `Password` | 3781–3788 |
| schemas | `Role` | 3790–3792 |
| schemas | `RegisterRequest` | 3794–3821 |
| schemas | `RegisterResult` | 3823–3832 |
| schemas | `LoginRequest` | 3834–3847 |
| schemas | `TeacherInfo` | 3849–3865 |
| schemas | `AuthData` | 3867–3879 |
| schemas | `Subject` | 3881–3883 |
| schemas | `GradeLevel` | 3885–3887 |
| schemas | `GameType` | 3889–3905 |
| schemas | `GameStatus` | 3907–3909 |
| schemas | `Voice` | 3911–3922 |
| schemas | `GenerateGameRequest` | 3924–3998 |
| schemas | `UnderstandGameRequest` | 4000–4017 |
| schemas | `ReviseGameRequest` | 4019–4033 |
| schemas | `ChatTurn` | 4035–4045 |
| schemas | `GameUnderstanding` | 4047–4099 |
| schemas | `GameUnderstandingResponse` | 4101–4130 |
| schemas | `GameUnderstandingResult` | 4132–4140 |
| schemas | `GameEnvelope` | 4142–4159 |
| schemas | `CpfGameEnvelope` | 4161–4166 |
| schemas | `Question` | 4168–4182 |
| schemas | `GameResponse` | 4184–4190 |
| schemas | `CpfGameResponse` | 4192–4211 |
| schemas | `DslGameResponse` | 4213–4294 |
| schemas | `GameResult` | 4296–4302 |
| schemas | `GameSummary` | 4304–4355 |
| schemas | `CurriculumReview` | 4357–4399 |
| schemas | `PublishResult` | 4401–4417 |
| schemas | `SessionType` | 4419–4424 |
| schemas | `SessionStatus` | 4426–4428 |
| schemas | `ParticipantStatus` | 4430–4435 |
| schemas | `InteractionStatus` | 4437–4439 |
| schemas | `GroupingStrategy` | 4441–4443 |
| schemas | `TeamInfo` | 4445–4458 |
| schemas | `TeamInput` | 4460–4468 |
| schemas | `CreateSessionRequest` | 4470–4498 |
| schemas | `ClassroomInput` | 4500–4518 |
| schemas | `Classroom` | 4520–4533 |
| schemas | `ClassroomStudent` | 4535–4547 |
| schemas | `ClassroomStudentsInput` | 4549–4566 |
| schemas | `ClassroomLearningProfile` | 4568–4582 |
| schemas | `FeedbackCategory` | 4584–4586 |
| schemas | `FeedbackStatus` | 4588–4590 |
| schemas | `FeedbackInput` | 4592–4604 |
| schemas | `FeedbackReceipt` | 4606–4611 |
| schemas | `FeedbackItem` | 4613–4624 |
| schemas | `FeedbackPage` | 4626–4637 |
| schemas | `TeacherProfileTeachingFields` | 4639–4652 |
| schemas | `TeacherOnboardingEnvelope` | 4654–4671 |
| schemas | `TeacherOnboardingUpdate` | 4673–4690 |
| schemas | `TeacherProfile` | 4692–4708 |
| schemas | `TeacherProfileUpdate` | 4710–4730 |
| schemas | `RememberSuggestion` | 4732–4736 |
| schemas | `SavedSuggestion` | 4738–4743 |
| schemas | `CreateSessionResult` | 4745–4769 |
| schemas | `SessionByCode` | 4771–4807 |
| schemas | `JoinRequest` | 4809–4829 |
| schemas | `JoinResult` | 4831–4849 |
| schemas | `TeamAssignRequest` | 4851–4857 |
| schemas | `StudentGameResponse` | 4859–4922 |
| schemas | `StudentOddOneOutImageQuestion` | 4924–4945 |
| schemas | `MatchingStudentItem` | 4947–4972 |
| schemas | `MatchingStudentQuestion` | 4974–5030 |
| schemas | `StudentVisualClozeImageQuestion` | 5032–5077 |
| schemas | `InteractionBase` | 5079–5090 |
| schemas | `InteractionRequest` | 5092–5240 |
| schemas | `InteractionResult` | 5242–5279 |
| schemas | `LeaderboardParticipant` | 5281–5299 |
| schemas | `LeaderboardTeam` | 5301–5321 |
| schemas | `Leaderboard` | 5323–5335 |
| schemas | `MyResult` | 5337–5383 |
| schemas | `SharedGameInfo` | 5385–5395 |
| schemas | `PlayRequest` | 5397–5405 |
| schemas | `PlayResult` | 5407–5426 |
| schemas | `SessionListItem` | 5428–5446 |
| schemas | `SessionDetail` | 5448–5494 |
| schemas | `SessionResults` | 5496–5554 |
| schemas | `QuestionInsightDetail` | 5556–5595 |
| schemas | `ReviewNeeded` | 5597–5620 |
| schemas | `GameInsights` | 5622–5652 |
| schemas | `QuestionInsight` | 5654–5686 |
| schemas | `ParticipantInteraction` | 5688–5711 |
| schemas | `PageInfo` | 5713–5728 |
| schemas | `TeacherAccountStatus` | 5730–5732 |
| schemas | `AdminBudgetConfig` | 5734–5743 |
| schemas | `AdminTeacher` | 5744–5762 |
| schemas | `AdminCreateTeacherRequest` | 5764–5779 |
| schemas | `AuditResult` | 5781–5783 |
| schemas | `AuditLogEntry` | 5785–5808 |
| schemas | `ServiceName` | 5810–5812 |
| schemas | `ServiceUsage` | 5814–5845 |
| schemas | `UsageReport` | 5847–5877 |
| schemas | `SystemStatus` | 5879–5902 |
| schemas | `AiConfigInput` | 5904–5925 |
| schemas | `AiConfigVersion` | 5927–5952 |
| schemas | `BlockedWords` | 5954–5961 |
