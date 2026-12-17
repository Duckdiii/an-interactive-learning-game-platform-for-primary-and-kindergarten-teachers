# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3441
- `components`: dòng 3442–6038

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
| POST | `/sessions/{sessionId}/questions/{questionId}/audio/{part}` | getQuizAudio | implemented | 2515–2535 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2540–2600 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2605–2639 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2644–2671 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2676–2702 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2707–2745 |
| POST | `/feedback` | submitFeedback | implemented | 2748–2783 |
| GET | `/admin/feedback` | adminListFeedback | implemented | 2786–2822 |
| PUT | `/admin/feedback/{feedbackId}/status` | adminUpdateFeedbackStatus | implemented | 2825–2857 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2860–2905 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2906–2943 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2948–2966 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2967–3001 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 3006–3029 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 3034–3053 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 3056–3118 |
| GET | `/admin/usage` | adminGetUsage | implemented | 3121–3175 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 3178–3203 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 3206–3230 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 3231–3266 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 3269–3302 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 3305–3333 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 3338–3368 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3373–3392 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3395–3411 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3412–3440 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3444–3450 |
| securitySchemes | `participantId` | 3451–3457 |
| securitySchemes | `refreshCookie` | 3458–3471 |
| parameters | `GameId` | 3474–3480 |
| parameters | `InsightsSessionType` | 3481–3487 |
| parameters | `InsightsFrom` | 3488–3495 |
| parameters | `InsightsTo` | 3496–3503 |
| parameters | `InsightsClassroom` | 3504–3510 |
| parameters | `Page` | 3511–3518 |
| parameters | `Size` | 3519–3526 |
| parameters | `TeacherId` | 3527–3533 |
| parameters | `VersionId` | 3534–3540 |
| parameters | `SessionId` | 3541–3547 |
| parameters | `ParticipantId` | 3548–3554 |
| parameters | `ShareCode` | 3555–3563 |
| parameters | `QuestionId` | 3564–3571 |
| headers | `RetryAfter` | 3574–3578 |
| headers | `SetRefreshCookie` | 3579–3584 |
| headers | `ClearRefreshCookie` | 3585–3588 |
| responses | `AuthSuccess` | 3591–3609 |
| responses | `ValidationError` | 3610–3617 |
| responses | `Unauthorized` | 3618–3625 |
| responses | `GameSuccess` | 3626–3631 |
| responses | `AdminTeacherSuccess` | 3632–3642 |
| responses | `TeacherStatusSuccess` | 3643–3660 |
| responses | `AiConfigVersionSuccess` | 3661–3671 |
| responses | `BlockedWordsSuccess` | 3672–3682 |
| responses | `SessionControlSuccess` | 3683–3700 |
| responses | `Forbidden` | 3701–3707 |
| responses | `NotFound` | 3708–3713 |
| responses | `Conflict` | 3714–3721 |
| responses | `UnprocessableContent` | 3722–3735 |
| responses | `AiTimeout` | 3736–3743 |
| responses | `ServiceUnavailable` | 3744–3755 |
| responses | `RateLimited` | 3756–3764 |
| responses | `InternalError` | 3765–3770 |
| schemas | `ErrorCode` | 3773–3814 |
| schemas | `ErrorBody` | 3816–3847 |
| schemas | `ErrorResponse` | 3849–3855 |
| schemas | `Password` | 3857–3864 |
| schemas | `Role` | 3866–3868 |
| schemas | `RegisterRequest` | 3870–3897 |
| schemas | `RegisterResult` | 3899–3908 |
| schemas | `LoginRequest` | 3910–3923 |
| schemas | `TeacherInfo` | 3925–3941 |
| schemas | `AuthData` | 3943–3955 |
| schemas | `Subject` | 3957–3959 |
| schemas | `GradeLevel` | 3961–3963 |
| schemas | `GameType` | 3965–3981 |
| schemas | `GameStatus` | 3983–3985 |
| schemas | `Voice` | 3987–3998 |
| schemas | `GenerateGameRequest` | 4000–4074 |
| schemas | `UnderstandGameRequest` | 4076–4093 |
| schemas | `ReviseGameRequest` | 4095–4109 |
| schemas | `ChatTurn` | 4111–4121 |
| schemas | `GameUnderstanding` | 4123–4175 |
| schemas | `GameUnderstandingResponse` | 4177–4206 |
| schemas | `GameUnderstandingResult` | 4208–4216 |
| schemas | `GameEnvelope` | 4218–4235 |
| schemas | `CpfGameEnvelope` | 4237–4242 |
| schemas | `Question` | 4244–4258 |
| schemas | `GameResponse` | 4260–4266 |
| schemas | `CpfGameResponse` | 4268–4287 |
| schemas | `DslGameResponse` | 4289–4370 |
| schemas | `GameResult` | 4372–4378 |
| schemas | `GameSummary` | 4380–4431 |
| schemas | `CurriculumReview` | 4433–4475 |
| schemas | `PublishResult` | 4477–4493 |
| schemas | `SessionType` | 4495–4500 |
| schemas | `SessionStatus` | 4502–4504 |
| schemas | `ParticipantStatus` | 4506–4511 |
| schemas | `InteractionStatus` | 4513–4515 |
| schemas | `GroupingStrategy` | 4517–4519 |
| schemas | `TeamInfo` | 4521–4534 |
| schemas | `TeamInput` | 4536–4544 |
| schemas | `CreateSessionRequest` | 4546–4574 |
| schemas | `ClassroomInput` | 4576–4594 |
| schemas | `Classroom` | 4596–4609 |
| schemas | `ClassroomStudent` | 4611–4623 |
| schemas | `ClassroomStudentsInput` | 4625–4642 |
| schemas | `ClassroomLearningProfile` | 4644–4658 |
| schemas | `FeedbackCategory` | 4660–4662 |
| schemas | `FeedbackStatus` | 4664–4666 |
| schemas | `FeedbackInput` | 4668–4680 |
| schemas | `FeedbackReceipt` | 4682–4687 |
| schemas | `FeedbackItem` | 4689–4700 |
| schemas | `FeedbackPage` | 4702–4713 |
| schemas | `TeacherProfileTeachingFields` | 4715–4728 |
| schemas | `TeacherOnboardingEnvelope` | 4730–4747 |
| schemas | `TeacherOnboardingUpdate` | 4749–4766 |
| schemas | `TeacherProfile` | 4768–4784 |
| schemas | `TeacherProfileUpdate` | 4786–4806 |
| schemas | `RememberSuggestion` | 4808–4812 |
| schemas | `SavedSuggestion` | 4814–4819 |
| schemas | `CreateSessionResult` | 4821–4845 |
| schemas | `SessionByCode` | 4847–4883 |
| schemas | `JoinRequest` | 4885–4905 |
| schemas | `JoinResult` | 4907–4925 |
| schemas | `TeamAssignRequest` | 4927–4933 |
| schemas | `StudentGameResponse` | 4935–4998 |
| schemas | `StudentOddOneOutImageQuestion` | 5000–5021 |
| schemas | `MatchingStudentItem` | 5023–5048 |
| schemas | `MatchingStudentQuestion` | 5050–5106 |
| schemas | `StudentVisualClozeImageQuestion` | 5108–5153 |
| schemas | `InteractionBase` | 5155–5166 |
| schemas | `InteractionRequest` | 5168–5316 |
| schemas | `InteractionResult` | 5318–5355 |
| schemas | `LeaderboardParticipant` | 5357–5375 |
| schemas | `LeaderboardTeam` | 5377–5397 |
| schemas | `Leaderboard` | 5399–5411 |
| schemas | `MyResult` | 5413–5459 |
| schemas | `SharedGameInfo` | 5461–5471 |
| schemas | `PlayRequest` | 5473–5481 |
| schemas | `PlayResult` | 5483–5502 |
| schemas | `SessionListItem` | 5504–5522 |
| schemas | `SessionDetail` | 5524–5570 |
| schemas | `SessionResults` | 5572–5630 |
| schemas | `QuestionInsightDetail` | 5632–5671 |
| schemas | `ReviewNeeded` | 5673–5696 |
| schemas | `GameInsights` | 5698–5728 |
| schemas | `QuestionInsight` | 5730–5762 |
| schemas | `ParticipantInteraction` | 5764–5787 |
| schemas | `PageInfo` | 5789–5804 |
| schemas | `TeacherAccountStatus` | 5806–5808 |
| schemas | `AdminBudgetConfig` | 5810–5819 |
| schemas | `AdminTeacher` | 5820–5838 |
| schemas | `AdminCreateTeacherRequest` | 5840–5855 |
| schemas | `AuditResult` | 5857–5859 |
| schemas | `AuditLogEntry` | 5861–5884 |
| schemas | `ServiceName` | 5886–5888 |
| schemas | `ServiceUsage` | 5890–5921 |
| schemas | `UsageReport` | 5923–5953 |
| schemas | `SystemStatus` | 5955–5978 |
| schemas | `AiConfigInput` | 5980–6001 |
| schemas | `AiConfigVersion` | 6003–6028 |
| schemas | `BlockedWords` | 6030–6037 |
