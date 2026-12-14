package com.aigameplatform.backend.dto.profile;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record OnboardingUpdate(
        @NotNull Action action,
        @Size(max = 255) String gameId
) {
    public enum Action { START, DEFER, RESTART, CREATED, PLAYED, SAVED }
}
