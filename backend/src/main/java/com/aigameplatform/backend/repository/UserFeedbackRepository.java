package com.aigameplatform.backend.repository;

import com.aigameplatform.backend.entity.UserFeedback;
import com.aigameplatform.backend.entity.enums.FeedbackCategory;
import com.aigameplatform.backend.entity.enums.FeedbackStatus;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserFeedbackRepository extends JpaRepository<UserFeedback, UUID> {
    Optional<UserFeedback> findByTeacherIdAndRequestId(String teacherId, UUID requestId);

    long countByTeacherIdAndCreatedAtAfter(String teacherId, Instant cutoff);

    @Query("""
            SELECT f FROM UserFeedback f
            WHERE (:category IS NULL OR f.category = :category)
              AND (:status IS NULL OR f.status = :status)
            """)
    Page<UserFeedback> findFiltered(FeedbackCategory category, FeedbackStatus status, Pageable pageable);
}
