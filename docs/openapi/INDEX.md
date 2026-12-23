# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3441
- `components`: dòng 3442–6106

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
| schemas | `GenerateGameRequest` | 4000–4084 |
| schemas | `UnderstandGameRequest` | 4086–4103 |
| schemas | `ReviseGameRequest` | 4105–4119 |
| schemas | `ChatTurn` | 4121–4131 |
| schemas | `GameUnderstanding` | 4133–4197 |
| schemas | `UnderstandingTiming` | 4199–4207 |
| schemas | `GameUnderstandingResponse` | 4209–4240 |
| schemas | `GameUnderstandingResult` | 4242–4250 |
| schemas | `GameEnvelope` | 4252–4269 |
| schemas | `CpfGameEnvelope` | 4271–4276 |
| schemas | `Question` | 4278–4292 |
| schemas | `GameResponse` | 4294–4300 |
| schemas | `CpfGameResponse` | 4302–4321 |
| schemas | `DslGameResponse` | 4323–4415 |
| schemas | `GameResult` | 4417–4423 |
| schemas | `GameSummary` | 4425–4476 |
| schemas | `CurriculumReview` | 4478–4520 |
| schemas | `PublishResult` | 4522–4538 |
| schemas | `SessionType` | 4540–4545 |
| schemas | `SessionStatus` | 4547–4549 |
| schemas | `ParticipantStatus` | 4551–4556 |
| schemas | `InteractionStatus` | 4558–4560 |
| schemas | `GroupingStrategy` | 4562–4564 |
| schemas | `TeamInfo` | 4566–4579 |
| schemas | `TeamInput` | 4581–4589 |
| schemas | `CreateSessionRequest` | 4591–4619 |
| schemas | `ClassroomInput` | 4621–4639 |
| schemas | `Classroom` | 4641–4654 |
| schemas | `ClassroomStudent` | 4656–4668 |
| schemas | `ClassroomStudentsInput` | 4670–4687 |
| schemas | `ClassroomLearningProfile` | 4689–4703 |
| schemas | `FeedbackCategory` | 4705–4707 |
| schemas | `FeedbackStatus` | 4709–4711 |
| schemas | `FeedbackInput` | 4713–4734 |
| schemas | `FeedbackReceipt` | 4736–4741 |
| schemas | `FeedbackItem` | 4743–4759 |
| schemas | `FeedbackPage` | 4761–4772 |
| schemas | `TeacherProfileTeachingFields` | 4774–4787 |
| schemas | `TeacherOnboardingEnvelope` | 4789–4806 |
| schemas | `TeacherOnboardingUpdate` | 4808–4825 |
| schemas | `TeacherProfile` | 4827–4843 |
| schemas | `TeacherProfileUpdate` | 4845–4865 |
| schemas | `RememberSuggestion` | 4867–4871 |
| schemas | `SavedSuggestion` | 4873–4878 |
| schemas | `CreateSessionResult` | 4880–4904 |
| schemas | `SessionByCode` | 4906–4942 |
| schemas | `JoinRequest` | 4944–4964 |
| schemas | `JoinResult` | 4966–4984 |
| schemas | `TeamAssignRequest` | 4986–4992 |
| schemas | `StudentGameResponse` | 4994–5061 |
| schemas | `StudentOddOneOutImageQuestion` | 5063–5084 |
| schemas | `MatchingStudentItem` | 5086–5111 |
| schemas | `MatchingStudentQuestion` | 5113–5169 |
| schemas | `StudentVisualClozeImageQuestion` | 5171–5216 |
| schemas | `InteractionBase` | 5218–5229 |
| schemas | `InteractionRequest` | 5231–5379 |
| schemas | `InteractionResult` | 5381–5418 |
| schemas | `LeaderboardParticipant` | 5420–5438 |
| schemas | `LeaderboardTeam` | 5440–5460 |
| schemas | `Leaderboard` | 5462–5474 |
| schemas | `MyResult` | 5476–5522 |
| schemas | `SharedGameInfo` | 5524–5538 |
| schemas | `PlayRequest` | 5540–5548 |
| schemas | `PlayResult` | 5550–5569 |
| schemas | `SessionListItem` | 5571–5589 |
| schemas | `SessionDetail` | 5591–5637 |
| schemas | `SessionResults` | 5639–5697 |
| schemas | `QuestionInsightDetail` | 5699–5738 |
| schemas | `ReviewNeeded` | 5740–5763 |
| schemas | `GameInsights` | 5765–5795 |
| schemas | `QuestionInsight` | 5797–5829 |
| schemas | `ParticipantInteraction` | 5831–5854 |
| schemas | `PageInfo` | 5856–5871 |
| schemas | `TeacherAccountStatus` | 5873–5875 |
| schemas | `AdminBudgetConfig` | 5877–5886 |
| schemas | `AdminTeacher` | 5887–5905 |
| schemas | `AdminCreateTeacherRequest` | 5907–5922 |
| schemas | `AuditResult` | 5924–5926 |
| schemas | `AuditLogEntry` | 5928–5951 |
| schemas | `ServiceName` | 5953–5955 |
| schemas | `ServiceUsage` | 5957–5988 |
| schemas | `UsageReport` | 5990–6020 |
| schemas | `SystemStatus` | 6022–6045 |
| schemas | `AiConfigInput` | 6047–6069 |
| schemas | `AiConfigVersion` | 6071–6096 |
| schemas | `BlockedWords` | 6098–6105 |
