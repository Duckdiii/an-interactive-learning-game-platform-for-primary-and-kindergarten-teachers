package com.aigameplatform.backend.entity;

import org.hibernate.annotations.BatchSize;
import com.aigameplatform.backend.entity.enums.FeedbackCategory;
import com.aigameplatform.backend.entity.enums.FeedbackStatus;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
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

    @Column(nullable = false)
    private boolean fromTeacher;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private FeedbackStatus status;

    @Column(nullable = false)
    private Instant createdAt;

    @ElementCollection
    @BatchSize(size = 100) // gộp truy vấn ảnh của cả trang admin, tránh N+1
    @CollectionTable(name = "user_feedback_images", joinColumns = @JoinColumn(name = "feedback_id"))
    @OrderColumn(name = "position")
    @Column(name = "image_url", nullable = false, length = 2048)
    private List<String> imageUrls = new ArrayList<>();

    public UserFeedback(String teacherId, UUID requestId, FeedbackCategory category,
            String message, Integer rating, List<String> imageUrls, boolean fromTeacher,
            Instant createdAt) {
        this.fromTeacher = fromTeacher;
        this.id = UUID.randomUUID();
        this.teacherId = teacherId;
        this.requestId = requestId;
        this.category = category;
        this.message = message;
        this.rating = rating;
        this.createdAt = createdAt;
        this.imageUrls.addAll(imageUrls);
        this.status = FeedbackStatus.NEW;
    }

    public void updateStatus(FeedbackStatus status) {
        this.status = status;
    }
}
