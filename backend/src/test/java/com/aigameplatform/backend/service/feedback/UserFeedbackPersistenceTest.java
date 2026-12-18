package com.aigameplatform.backend.service.feedback;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.aigameplatform.backend.db.AbstractPostgresTest;
import com.aigameplatform.backend.dto.feedback.FeedbackDtos;
import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.entity.enums.FeedbackCategory;
import com.aigameplatform.backend.entity.enums.FeedbackStatus;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.repository.TeacherRepository;
import java.math.BigDecimal;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class UserFeedbackPersistenceTest extends AbstractPostgresTest {
    @Autowired UserFeedbackService service;
    @Autowired TeacherRepository teachers;

    @Test
    void concurrentRetriesCreateOneItemAndAdminCanFilterAndUpdateIt() {
        String teacher = teacher();
        var input = new FeedbackDtos.Input(UUID.randomUUID(), "BUG", "  Gặp lỗi khi lưu  ", BigDecimal.valueOf(3));
        var first = CompletableFuture.supplyAsync(() -> service.submit(teacher, input));
        var second = CompletableFuture.supplyAsync(() -> service.submit(teacher, input));
        var sent = first.join();
        assertThat(second.join()).isEqualTo(sent);
        assertThat(service.list(FeedbackCategory.BUG, FeedbackStatus.NEW, 0).items().stream()
                .filter(item -> item.id().equals(sent.id())))
                .containsExactly(new FeedbackDtos.Item(sent.id(), FeedbackCategory.BUG, "Gặp lỗi khi lưu",
                        3, FeedbackStatus.NEW, sent.createdAt()));

        assertThatThrownBy(() -> service.submit(teacher, new FeedbackDtos.Input(
                input.requestId(), input.category(), "Thay đổi nội dung", null)))
                .isInstanceOfSatisfying(ApiException.class,
                        problem -> assertThat(problem.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));
        service.updateStatus(sent.id(), FeedbackStatus.RESOLVED);
        assertThat(service.list(null, FeedbackStatus.RESOLVED, 0).items())
                .anySatisfy(item -> assertThat(item.id()).isEqualTo(sent.id()));
        assertThat(service.list(null, FeedbackStatus.NEW, 0).items())
                .noneSatisfy(item -> assertThat(item.id()).isEqualTo(sent.id()));
    }

    @Test
    void rateLimitAppliesPerTeacherButAlreadyAcceptedRequestsCanStillBeRetried() {
        String teacher = teacher();
        var firstInput = new FeedbackDtos.Input(UUID.randomUUID(), "GENERAL", "Góp ý ban đầu", null);
        var first = service.submit(teacher, firstInput);
        for (int i = 0; i < 4; i++) {
            service.submit(teacher, new FeedbackDtos.Input(UUID.randomUUID(), "GENERAL", "Góp ý thêm", null));
        }
        var next = new FeedbackDtos.Input(UUID.randomUUID(), "GENERAL", "Góp ý mới", null);
        assertThatThrownBy(() -> service.submit(teacher, next)).isInstanceOfSatisfying(ApiException.class,
                problem -> assertThat(problem.getErrorCode()).isEqualTo(ErrorCode.RATE_LIMITED));
        assertThat(service.submit(teacher, firstInput)).isEqualTo(first);
        assertThat(service.submit(teacher(), firstInput).id()).isNotEqualTo(first.id());
    }

    private String teacher() {
        var teacher = new Teacher();
        teacher.setFullName("Giáo viên thử nghiệm");
        teacher.setEmail(UUID.randomUUID() + "@example.test");
        teacher.setPasswordHash("unused");
        return teachers.saveAndFlush(teacher).getId();
    }
}
