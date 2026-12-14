package com.aigameplatform.backend.dto.profile;

import com.aigameplatform.backend.entity.TeacherOnboarding.Step;
import com.fasterxml.jackson.annotation.JsonInclude;

public record OnboardingState(
        Step step,
        @JsonInclude(JsonInclude.Include.ALWAYS) String gameId,
        boolean showInvitation,
        boolean dismissed
) { }
