package com.aigameplatform.backend.entity;

import com.aigameplatform.backend.entity.enums.FeedbackCategory;
import com.aigameplatform.backend.entity.enums.FeedbackStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "user_feedback")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserFeedback {
    @Id
    private UUID id;

    @Column(nullable = false)
    private String teacherId;

    @Column(nullable = false)
    private UUID requestId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private FeedbackCategory category;

    @Column(nullable = false, length = 2000)
    private String message;

    private Integer rating;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private FeedbackStatus status;

    @Column(nullable = false)
    private Instant createdAt;

    public UserFeedback(String teacherId, UUID requestId, FeedbackCategory category,
            String message, Integer rating, Instant createdAt) {
        this.id = UUID.randomUUID();
        this.teacherId = teacherId;
        this.requestId = requestId;
        this.category = category;
        this.message = message;
        this.rating = rating;
        this.createdAt = createdAt;
        this.status = FeedbackStatus.NEW;
    }

    public void updateStatus(FeedbackStatus status) {
        this.status = status;
    }
}
