package com.aigameplatform.backend.dto.feedback;

import com.aigameplatform.backend.entity.enums.FeedbackCategory;
import com.aigameplatform.backend.entity.enums.FeedbackStatus;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class FeedbackDtos {
    private FeedbackDtos() { }

    public record Input(@NotNull UUID requestId, @NotNull @Pattern(regexp = "BUG|SUGGESTION|GENERAL") String category,
            @NotBlank @Size(max = 2000) @Pattern(regexp = "[^\\x00]*") String message,
            @Min(1) @Max(5) @Digits(integer = 1, fraction = 0) BigDecimal rating,
            @Size(max = 3) List<@NotNull @Size(max = 2048) String> imageUrls,
            Boolean fromTeacher) {
        public Input {
            rating = rating == null ? null : rating.stripTrailingZeros();
            imageUrls = imageUrls == null ? List.of() : imageUrls;
            fromTeacher = Boolean.TRUE.equals(fromTeacher);
        }

        public Input(UUID requestId, String category, String message, BigDecimal rating, List<String> imageUrls) {
            this(requestId, category, message, rating, imageUrls, false);
        }
    }

    public record Receipt(UUID id, Instant createdAt) { }

    public record Item(UUID id, FeedbackCategory category, String message, Integer rating,
            FeedbackStatus status, Instant createdAt, List<String> imageUrls,
            boolean fromTeacher) { }

    public record StatusUpdate(@NotNull @Pattern(regexp = "NEW|IN_REVIEW|RESOLVED") String status) { }
}
