# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3408
- `components`: dòng 3409–6005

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
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1330–1377 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1378–1419 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1424–1448 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1453–1473 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1478–1497 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1502–1524 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1529–1558 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1563–1590 |
| GET | `/teacher/onboarding` | getTeacherOnboarding | implemented | 1593–1610 |
| POST | `/teacher/onboarding` | updateTeacherOnboarding | implemented | 1611–1639 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1642–1666 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1667–1701 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1702–1718 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1721–1747 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1748–1785 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1786–1801 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1809–1825 |
| GET | `/classrooms` | listClassrooms | implemented | 1828–1853 |
| POST | `/classrooms` | createClassroom | implemented | 1854–1887 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1896–1933 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1934–1950 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1959–1987 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1988–2031 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 2036–2079 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 2089–2124 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 2127–2165 |
| DELETE | `/sessions/{sessionId}/participants/{participantId}` | removeParticipant | implemented | 2174–2203 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2209–2240 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2246–2293 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2296–2339 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2344–2400 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2405–2450 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2455–2502 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2507–2567 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2572–2606 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2611–2638 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2643–2669 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2674–2712 |
| POST | `/feedback` | submitFeedback | implemented | 2715–2750 |
| GET | `/admin/feedback` | adminListFeedback | implemented | 2753–2789 |
| PUT | `/admin/feedback/{feedbackId}/status` | adminUpdateFeedbackStatus | implemented | 2792–2824 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2827–2872 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2873–2910 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2915–2933 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2934–2968 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2973–2996 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 3001–3020 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 3023–3085 |
| GET | `/admin/usage` | adminGetUsage | implemented | 3088–3142 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 3145–3170 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 3173–3197 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 3198–3233 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 3236–3269 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3272–3300 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3305–3335 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3340–3359 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3362–3378 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3379–3407 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3411–3417 |
| securitySchemes | `participantId` | 3418–3424 |
| securitySchemes | `refreshCookie` | 3425–3438 |
| parameters | `GameId` | 3441–3447 |
| parameters | `InsightsSessionType` | 3448–3454 |
| parameters | `InsightsFrom` | 3455–3462 |
| parameters | `InsightsTo` | 3463–3470 |
| parameters | `InsightsClassroom` | 3471–3477 |
| parameters | `Page` | 3478–3485 |
| parameters | `Size` | 3486–3493 |
| parameters | `TeacherId` | 3494–3500 |
| parameters | `VersionId` | 3501–3507 |
| parameters | `SessionId` | 3508–3514 |
| parameters | `ParticipantId` | 3515–3521 |
| parameters | `ShareCode` | 3522–3530 |
| parameters | `QuestionId` | 3531–3538 |
| headers | `RetryAfter` | 3541–3545 |
| headers | `SetRefreshCookie` | 3546–3551 |
| headers | `ClearRefreshCookie` | 3552–3555 |
| responses | `AuthSuccess` | 3558–3576 |
| responses | `ValidationError` | 3577–3584 |
| responses | `Unauthorized` | 3585–3592 |
| responses | `GameSuccess` | 3593–3598 |
| responses | `AdminTeacherSuccess` | 3599–3609 |
| responses | `TeacherStatusSuccess` | 3610–3627 |
| responses | `AiConfigVersionSuccess` | 3628–3638 |
| responses | `BlockedWordsSuccess` | 3639–3649 |
| responses | `SessionControlSuccess` | 3650–3667 |
| responses | `Forbidden` | 3668–3674 |
| responses | `NotFound` | 3675–3680 |
| responses | `Conflict` | 3681–3688 |
| responses | `UnprocessableContent` | 3689–3702 |
| responses | `AiTimeout` | 3703–3710 |
| responses | `ServiceUnavailable` | 3711–3722 |
| responses | `RateLimited` | 3723–3731 |
| responses | `InternalError` | 3732–3737 |
| schemas | `ErrorCode` | 3740–3781 |
| schemas | `ErrorBody` | 3783–3814 |
| schemas | `ErrorResponse` | 3816–3822 |
| schemas | `Password` | 3824–3831 |
| schemas | `Role` | 3833–3835 |
| schemas | `RegisterRequest` | 3837–3864 |
| schemas | `RegisterResult` | 3866–3875 |
| schemas | `LoginRequest` | 3877–3890 |
| schemas | `TeacherInfo` | 3892–3908 |
| schemas | `AuthData` | 3910–3922 |
| schemas | `Subject` | 3924–3926 |
| schemas | `GradeLevel` | 3928–3930 |
| schemas | `GameType` | 3932–3948 |
| schemas | `GameStatus` | 3950–3952 |
| schemas | `Voice` | 3954–3965 |
| schemas | `GenerateGameRequest` | 3967–4041 |
| schemas | `UnderstandGameRequest` | 4043–4060 |
| schemas | `ReviseGameRequest` | 4062–4076 |
| schemas | `ChatTurn` | 4078–4088 |
| schemas | `GameUnderstanding` | 4090–4142 |
| schemas | `GameUnderstandingResponse` | 4144–4173 |
| schemas | `GameUnderstandingResult` | 4175–4183 |
| schemas | `GameEnvelope` | 4185–4202 |
| schemas | `CpfGameEnvelope` | 4204–4209 |
| schemas | `Question` | 4211–4225 |
| schemas | `GameResponse` | 4227–4233 |
| schemas | `CpfGameResponse` | 4235–4254 |
| schemas | `DslGameResponse` | 4256–4337 |
| schemas | `GameResult` | 4339–4345 |
| schemas | `GameSummary` | 4347–4398 |
| schemas | `CurriculumReview` | 4400–4442 |
| schemas | `PublishResult` | 4444–4460 |
| schemas | `SessionType` | 4462–4467 |
| schemas | `SessionStatus` | 4469–4471 |
| schemas | `ParticipantStatus` | 4473–4478 |
| schemas | `InteractionStatus` | 4480–4482 |
| schemas | `GroupingStrategy` | 4484–4486 |
| schemas | `TeamInfo` | 4488–4501 |
| schemas | `TeamInput` | 4503–4511 |
| schemas | `CreateSessionRequest` | 4513–4541 |
| schemas | `ClassroomInput` | 4543–4561 |
| schemas | `Classroom` | 4563–4576 |
| schemas | `ClassroomStudent` | 4578–4590 |
| schemas | `ClassroomStudentsInput` | 4592–4609 |
| schemas | `ClassroomLearningProfile` | 4611–4625 |
| schemas | `FeedbackCategory` | 4627–4629 |
| schemas | `FeedbackStatus` | 4631–4633 |
| schemas | `FeedbackInput` | 4635–4647 |
| schemas | `FeedbackReceipt` | 4649–4654 |
| schemas | `FeedbackItem` | 4656–4667 |
| schemas | `FeedbackPage` | 4669–4680 |
| schemas | `TeacherProfileTeachingFields` | 4682–4695 |
| schemas | `TeacherOnboardingEnvelope` | 4697–4714 |
| schemas | `TeacherOnboardingUpdate` | 4716–4733 |
| schemas | `TeacherProfile` | 4735–4751 |
| schemas | `TeacherProfileUpdate` | 4753–4773 |
| schemas | `RememberSuggestion` | 4775–4779 |
| schemas | `SavedSuggestion` | 4781–4786 |
| schemas | `CreateSessionResult` | 4788–4812 |
| schemas | `SessionByCode` | 4814–4850 |
| schemas | `JoinRequest` | 4852–4872 |
| schemas | `JoinResult` | 4874–4892 |
| schemas | `TeamAssignRequest` | 4894–4900 |
| schemas | `StudentGameResponse` | 4902–4965 |
| schemas | `StudentOddOneOutImageQuestion` | 4967–4988 |
| schemas | `MatchingStudentItem` | 4990–5015 |
| schemas | `MatchingStudentQuestion` | 5017–5073 |
| schemas | `StudentVisualClozeImageQuestion` | 5075–5120 |
| schemas | `InteractionBase` | 5122–5133 |
| schemas | `InteractionRequest` | 5135–5283 |
| schemas | `InteractionResult` | 5285–5322 |
| schemas | `LeaderboardParticipant` | 5324–5342 |
| schemas | `LeaderboardTeam` | 5344–5364 |
| schemas | `Leaderboard` | 5366–5378 |
| schemas | `MyResult` | 5380–5426 |
| schemas | `SharedGameInfo` | 5428–5438 |
| schemas | `PlayRequest` | 5440–5448 |
| schemas | `PlayResult` | 5450–5469 |
| schemas | `SessionListItem` | 5471–5489 |
| schemas | `SessionDetail` | 5491–5537 |
| schemas | `SessionResults` | 5539–5597 |
| schemas | `QuestionInsightDetail` | 5599–5638 |
| schemas | `ReviewNeeded` | 5640–5663 |
| schemas | `GameInsights` | 5665–5695 |
| schemas | `QuestionInsight` | 5697–5729 |
| schemas | `ParticipantInteraction` | 5731–5754 |
| schemas | `PageInfo` | 5756–5771 |
| schemas | `TeacherAccountStatus` | 5773–5775 |
| schemas | `AdminBudgetConfig` | 5777–5786 |
| schemas | `AdminTeacher` | 5787–5805 |
| schemas | `AdminCreateTeacherRequest` | 5807–5822 |
| schemas | `AuditResult` | 5824–5826 |
| schemas | `AuditLogEntry` | 5828–5851 |
| schemas | `ServiceName` | 5853–5855 |
| schemas | `ServiceUsage` | 5857–5888 |
| schemas | `UsageReport` | 5890–5920 |
| schemas | `SystemStatus` | 5922–5945 |
| schemas | `AiConfigInput` | 5947–5968 |
| schemas | `AiConfigVersion` | 5970–5995 |
| schemas | `BlockedWords` | 5997–6004 |
