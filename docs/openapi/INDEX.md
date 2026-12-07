# Chỉ mục `openapi.yaml`

> Sinh tự động bởi `node scripts/openapi/build-index.mjs`. Không sửa tay; sửa `openapi.yaml` xong thì chạy lại lệnh này (có test kiểm INDEX còn mới).
> Dùng để đọc đúng đoạn cần (`Read` với `offset`/`limit`) thay vì nạp cả file. Nguồn sự thật vẫn là `openapi.yaml`.

## Phần đầu file

- `info`: dòng 3–26
- `servers`: dòng 27–30
- `tags`: dòng 31–75
- `paths`: dòng 76–3087
- `components`: dòng 3088–5541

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
| POST | `/games/{gameId}/regenerate` | regenerateGame | implemented | 795–846 |
| POST | `/games/{gameId}/revise` | reviseGame | implemented | 851–890 |
| GET | `/games/{gameId}/curriculum-review` | getGameCurriculumReview | implemented | 895–929 |
| POST | `/games/{gameId}/questions/{questionId}/regenerate` | regenerateQuestion | implemented | 935–1007 |
| POST | `/games/validate-text` | validateGameText | implemented | 1010–1066 |
| GET | `/media/pexels-search` | searchPexelsImages | implemented | 1069–1123 |
| POST | `/media/upload` | uploadMedia | implemented | 1126–1193 |
| GET | `/media/{group}/{name}` | downloadMedia | implemented | 1196–1227 |
| POST | `/games/{gameId}/sessions` | createSession | implemented | 1232–1277 |
| GET | `/games/{gameId}/sessions` | listGameSessions | implemented | 1278–1319 |
| POST | `/sessions/{sessionId}/start` | startSession | implemented | 1324–1347 |
| POST | `/sessions/{sessionId}/pause` | pauseSession | implemented | 1352–1372 |
| POST | `/sessions/{sessionId}/resume` | resumeSession | implemented | 1377–1396 |
| POST | `/sessions/{sessionId}/close` | closeSession | implemented | 1401–1421 |
| GET | `/sessions/{sessionId}` | getSession | implemented | 1426–1455 |
| GET | `/sessions/{sessionId}/results` | getSessionResults | implemented | 1460–1487 |
| GET | `/teacher/profile` | getTeacherProfile | implemented | 1490–1514 |
| POST | `/teacher/profile` | saveTeacherProfile | implemented | 1515–1549 |
| DELETE | `/teacher/profile` | deleteTeacherProfile | implemented | 1550–1566 |
| GET | `/teacher/suggestions` | listTeacherSuggestions | implemented | 1569–1595 |
| POST | `/teacher/suggestions` | rememberTeacherSuggestion | implemented | 1596–1633 |
| DELETE | `/teacher/suggestions` | clearTeacherSuggestions | implemented | 1634–1649 |
| DELETE | `/teacher/suggestions/{suggestionId}` | deleteTeacherSuggestion | implemented | 1657–1673 |
| GET | `/classrooms` | listClassrooms | implemented | 1676–1701 |
| POST | `/classrooms` | createClassroom | implemented | 1702–1735 |
| PUT | `/classrooms/{classroomId}` | updateClassroom | implemented | 1744–1781 |
| DELETE | `/classrooms/{classroomId}` | deleteClassroom | implemented | 1782–1798 |
| GET | `/classrooms/{classroomId}/students` | listClassroomStudents | implemented | 1807–1835 |
| PUT | `/classrooms/{classroomId}/students` | replaceClassroomStudents | implemented | 1836–1879 |
| GET | `/games/{gameId}/insights` | getGameInsights | extended-pending | 1884–1927 |
| GET | `/games/{gameId}/questions/{questionId}/insights` | getQuestionInsights | extended-pending | 1937–1972 |
| GET | `/insights/review-needed` | listReviewNeeded | extended-pending | 1975–2013 |
| GET | `/sessions/{sessionId}/participants/{participantId}/interactions` | getParticipantInteractions | implemented | 2019–2050 |
| PUT | `/sessions/{sessionId}/participants/{participantId}/team` | assignParticipantTeam | implemented | 2056–2103 |
| GET | `/sessions/by-code/{accessCode}` | getSessionByCode | implemented | 2106–2141 |
| POST | `/sessions/{sessionId}/join` | joinSession | implemented | 2146–2193 |
| PUT | `/sessions/{sessionId}/my-team` | changeMyTeam | implemented | 2198–2243 |
| GET | `/sessions/{sessionId}/questions` | getSessionQuestions | implemented | 2248–2295 |
| POST | `/sessions/{sessionId}/interactions` | submitInteraction | implemented | 2300–2360 |
| GET | `/sessions/{sessionId}/leaderboard` | getLeaderboard | implemented | 2365–2397 |
| GET | `/sessions/{sessionId}/my-result` | getMyResult | implemented | 2402–2429 |
| GET | `/games/shared/{shareCode}` | getSharedGame | implemented | 2434–2460 |
| POST | `/games/shared/{shareCode}/play` | playSharedGame | implemented | 2465–2503 |
| GET | `/admin/teachers` | adminListTeachers | implemented | 2506–2551 |
| POST | `/admin/teachers` | adminCreateTeacher | implemented | 2552–2589 |
| GET | `/admin/teachers/{teacherId}` | adminGetTeacher | implemented | 2594–2612 |
| PUT | `/admin/teachers/{teacherId}` | adminUpdateTeacher | implemented | 2613–2647 |
| POST | `/admin/teachers/{teacherId}/lock` | adminLockTeacher | implemented | 2652–2675 |
| POST | `/admin/teachers/{teacherId}/unlock` | adminUnlockTeacher | implemented | 2680–2699 |
| GET | `/admin/audit-logs` | adminListAuditLogs | implemented | 2702–2764 |
| GET | `/admin/usage` | adminGetUsage | implemented | 2767–2821 |
| GET | `/admin/system-status` | adminGetSystemStatus | implemented | 2824–2849 |
| GET | `/admin/budget-config` | adminGetBudgetConfig | implemented | 2852–2876 |
| POST | `/admin/budget-config` | adminUpdateBudgetConfig | implemented | 2877–2912 |
| GET | `/admin/ai-config` | adminGetAiConfig | implemented | 2915–2948 |
| POST | `/admin/ai-config/versions` | adminCreateAiConfigVersion | implemented | 2951–2979 |
| POST | `/admin/ai-config/versions/{versionId}/freeze` | adminFreezeAiConfigVersion | implemented | 2984–3014 |
| POST | `/admin/ai-config/versions/{versionId}/activate` | adminActivateAiConfigVersion | implemented | 3019–3038 |
| GET | `/admin/safety/blocked-words` | adminGetBlockedWords | implemented | 3041–3057 |
| PUT | `/admin/safety/blocked-words` | adminReplaceBlockedWords | implemented | 3058–3086 |

## Components

| Loại | Tên | Dòng |
|---|---|---|
| securitySchemes | `bearerAuth` | 3090–3096 |
| securitySchemes | `participantId` | 3097–3103 |
| securitySchemes | `refreshCookie` | 3104–3117 |
| parameters | `GameId` | 3120–3126 |
| parameters | `InsightsSessionType` | 3127–3133 |
| parameters | `InsightsFrom` | 3134–3141 |
| parameters | `InsightsTo` | 3142–3149 |
| parameters | `InsightsClassroom` | 3150–3156 |
| parameters | `Page` | 3157–3164 |
| parameters | `Size` | 3165–3172 |
| parameters | `TeacherId` | 3173–3179 |
| parameters | `VersionId` | 3180–3186 |
| parameters | `SessionId` | 3187–3193 |
| parameters | `ParticipantId` | 3194–3200 |
| parameters | `ShareCode` | 3201–3209 |
| parameters | `QuestionId` | 3210–3217 |
| headers | `RetryAfter` | 3220–3224 |
| headers | `SetRefreshCookie` | 3225–3230 |
| headers | `ClearRefreshCookie` | 3231–3234 |
| responses | `AuthSuccess` | 3237–3255 |
| responses | `ValidationError` | 3256–3263 |
| responses | `Unauthorized` | 3264–3271 |
| responses | `GameSuccess` | 3272–3277 |
| responses | `AdminTeacherSuccess` | 3278–3288 |
| responses | `TeacherStatusSuccess` | 3289–3306 |
| responses | `AiConfigVersionSuccess` | 3307–3317 |
| responses | `BlockedWordsSuccess` | 3318–3328 |
| responses | `SessionControlSuccess` | 3329–3346 |
| responses | `Forbidden` | 3347–3353 |
| responses | `NotFound` | 3354–3359 |
| responses | `Conflict` | 3360–3367 |
| responses | `UnprocessableContent` | 3368–3381 |
| responses | `AiTimeout` | 3382–3389 |
| responses | `ServiceUnavailable` | 3390–3401 |
| responses | `RateLimited` | 3402–3410 |
| responses | `InternalError` | 3411–3416 |
| schemas | `ErrorCode` | 3419–3460 |
| schemas | `ErrorBody` | 3462–3493 |
| schemas | `ErrorResponse` | 3495–3501 |
| schemas | `Password` | 3503–3510 |
| schemas | `Role` | 3512–3514 |
| schemas | `RegisterRequest` | 3516–3541 |
| schemas | `RegisterResult` | 3543–3552 |
| schemas | `LoginRequest` | 3554–3567 |
| schemas | `TeacherInfo` | 3569–3585 |
| schemas | `AuthData` | 3587–3599 |
| schemas | `Subject` | 3601–3603 |
| schemas | `GradeLevel` | 3605–3607 |
| schemas | `GameType` | 3609–3625 |
| schemas | `GameStatus` | 3627–3629 |
| schemas | `Voice` | 3631–3642 |
| schemas | `GenerateGameRequest` | 3644–3718 |
| schemas | `UnderstandGameRequest` | 3720–3737 |
| schemas | `ReviseGameRequest` | 3739–3753 |
| schemas | `ChatTurn` | 3755–3765 |
| schemas | `GameUnderstanding` | 3767–3819 |
| schemas | `GameUnderstandingResponse` | 3821–3850 |
| schemas | `GameUnderstandingResult` | 3852–3860 |
| schemas | `GameEnvelope` | 3862–3879 |
| schemas | `CpfGameEnvelope` | 3881–3886 |
| schemas | `Question` | 3888–3902 |
| schemas | `GameResponse` | 3904–3910 |
| schemas | `CpfGameResponse` | 3912–3931 |
| schemas | `DslGameResponse` | 3933–4014 |
| schemas | `GameResult` | 4016–4022 |
| schemas | `GameSummary` | 4024–4075 |
| schemas | `CurriculumReview` | 4077–4119 |
| schemas | `PublishResult` | 4121–4137 |
| schemas | `SessionType` | 4139–4144 |
| schemas | `SessionStatus` | 4146–4148 |
| schemas | `ParticipantStatus` | 4150–4155 |
| schemas | `InteractionStatus` | 4157–4159 |
| schemas | `GroupingStrategy` | 4161–4163 |
| schemas | `TeamInfo` | 4165–4178 |
| schemas | `TeamInput` | 4180–4188 |
| schemas | `CreateSessionRequest` | 4190–4218 |
| schemas | `ClassroomInput` | 4220–4238 |
| schemas | `Classroom` | 4240–4253 |
| schemas | `ClassroomStudent` | 4255–4267 |
| schemas | `ClassroomStudentsInput` | 4269–4286 |
| schemas | `ClassroomLearningProfile` | 4288–4302 |
| schemas | `TeacherProfile` | 4304–4317 |
| schemas | `RememberSuggestion` | 4319–4323 |
| schemas | `SavedSuggestion` | 4325–4330 |
| schemas | `CreateSessionResult` | 4332–4356 |
| schemas | `SessionByCode` | 4358–4391 |
| schemas | `JoinRequest` | 4393–4413 |
| schemas | `JoinResult` | 4415–4433 |
| schemas | `TeamAssignRequest` | 4435–4441 |
| schemas | `StudentGameResponse` | 4443–4506 |
| schemas | `StudentOddOneOutImageQuestion` | 4508–4529 |
| schemas | `MatchingStudentItem` | 4531–4556 |
| schemas | `MatchingStudentQuestion` | 4558–4614 |
| schemas | `StudentVisualClozeImageQuestion` | 4616–4661 |
| schemas | `InteractionBase` | 4663–4674 |
| schemas | `InteractionRequest` | 4676–4824 |
| schemas | `InteractionResult` | 4826–4862 |
| schemas | `LeaderboardParticipant` | 4864–4881 |
| schemas | `LeaderboardTeam` | 4883–4903 |
| schemas | `Leaderboard` | 4905–4917 |
| schemas | `MyResult` | 4919–4964 |
| schemas | `SharedGameInfo` | 4966–4976 |
| schemas | `PlayRequest` | 4978–4986 |
| schemas | `PlayResult` | 4988–5007 |
| schemas | `SessionListItem` | 5009–5027 |
| schemas | `SessionDetail` | 5029–5074 |
| schemas | `SessionResults` | 5076–5133 |
| schemas | `QuestionInsightDetail` | 5135–5174 |
| schemas | `ReviewNeeded` | 5176–5199 |
| schemas | `GameInsights` | 5201–5231 |
| schemas | `QuestionInsight` | 5233–5265 |
| schemas | `ParticipantInteraction` | 5267–5290 |
| schemas | `PageInfo` | 5292–5307 |
| schemas | `TeacherAccountStatus` | 5309–5311 |
| schemas | `AdminBudgetConfig` | 5313–5322 |
| schemas | `AdminTeacher` | 5323–5341 |
| schemas | `AdminCreateTeacherRequest` | 5343–5358 |
| schemas | `AuditResult` | 5360–5362 |
| schemas | `AuditLogEntry` | 5364–5387 |
| schemas | `ServiceName` | 5389–5391 |
| schemas | `ServiceUsage` | 5393–5424 |
| schemas | `UsageReport` | 5426–5456 |
| schemas | `SystemStatus` | 5458–5481 |
| schemas | `AiConfigInput` | 5483–5504 |
| schemas | `AiConfigVersion` | 5506–5531 |
| schemas | `BlockedWords` | 5533–5540 |
