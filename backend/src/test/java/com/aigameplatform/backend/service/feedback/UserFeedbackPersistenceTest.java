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
import com.aigameplatform.backend.service.media.MediaStorageService;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class UserFeedbackPersistenceTest extends AbstractPostgresTest {
    @Autowired UserFeedbackService service;
    @Autowired TeacherRepository teachers;
    @Autowired MediaStorageService storage;

    @Test
    void concurrentRetriesCreateOneItemAndAdminCanFilterAndUpdateIt() {
        String teacher = teacher();
        var input = new FeedbackDtos.Input(UUID.randomUUID(), "BUG", "  Gặp lỗi khi lưu  ", BigDecimal.valueOf(3), null);
        var first = CompletableFuture.supplyAsync(() -> service.submit(teacher, input));
        var second = CompletableFuture.supplyAsync(() -> service.submit(teacher, input));
        var sent = first.join();
        assertThat(second.join()).isEqualTo(sent);
        assertThat(service.list(FeedbackCategory.BUG, FeedbackStatus.NEW, 0).items().stream()
                .filter(item -> item.id().equals(sent.id())))
                .containsExactly(new FeedbackDtos.Item(sent.id(), FeedbackCategory.BUG, "Gặp lỗi khi lưu",
                        3, FeedbackStatus.NEW, sent.createdAt(), List.of(), false));

        assertThatThrownBy(() -> service.submit(teacher, new FeedbackDtos.Input(
                input.requestId(), input.category(), "Thay đổi nội dung", null, null)))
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
        var firstInput = new FeedbackDtos.Input(UUID.randomUUID(), "GENERAL", "Góp ý ban đầu", null, null);
        var first = service.submit(teacher, firstInput);
        for (int i = 0; i < 4; i++) {
            service.submit(teacher, new FeedbackDtos.Input(UUID.randomUUID(), "GENERAL", "Góp ý thêm", null, null));
        }
        var next = new FeedbackDtos.Input(UUID.randomUUID(), "GENERAL", "Góp ý mới", null, null);
        assertThatThrownBy(() -> service.submit(teacher, next)).isInstanceOfSatisfying(ApiException.class,
                problem -> assertThat(problem.getErrorCode()).isEqualTo(ErrorCode.RATE_LIMITED));
        assertThat(service.submit(teacher, firstInput)).isEqualTo(first);
        assertThat(service.submit(teacher(), firstInput).id()).isNotEqualTo(first.id());
    }

    @Test
    void keepsOwnUploadedImagesInOrderAndRejectsOtherUrls() {
        String teacher = teacher();
        var images = List.of(storage.upload("uploads/" + UUID.randomUUID() + ".png", new byte[] {1}, "image/png"),
                storage.upload("uploads/" + UUID.randomUUID() + ".jpg", new byte[] {2}, "image/jpeg"));
        var sent = service.submit(teacher, new FeedbackDtos.Input(UUID.randomUUID(), "BUG", "Có ảnh", null, images));
        assertThat(service.list(null, null, 0).items()).filteredOn(item -> item.id().equals(sent.id()))
                .singleElement().satisfies(item -> assertThat(item.imageUrls()).isEqualTo(images));

        var marked = service.submit(teacher,
                new FeedbackDtos.Input(UUID.randomUUID(), "GENERAL", "Tôi là giáo viên", null, null, true));
        assertThat(service.list(FeedbackCategory.GENERAL, FeedbackStatus.NEW, 0).items())
                .filteredOn(item -> item.id().equals(marked.id()))
                .singleElement().satisfies(item -> assertThat(item.fromTeacher()).isTrue());

        var requestId = UUID.randomUUID();
        service.submit(teacher, new FeedbackDtos.Input(requestId, "BUG", "Đổi ảnh", null, images));
        assertThatThrownBy(() -> service.submit(teacher,
                new FeedbackDtos.Input(requestId, "BUG", "Đổi ảnh", null, images.subList(0, 1))))
                .isInstanceOfSatisfying(ApiException.class,
                        problem -> assertThat(problem.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));

        var foreign = new FeedbackDtos.Input(UUID.randomUUID(), "BUG", "Ảnh lạ", null,
                List.of("https://example.test/a.png"));
        assertThatThrownBy(() -> service.submit(teacher, foreign)).isInstanceOfSatisfying(ApiException.class,
                problem -> assertThat(problem.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR));
    }

    private String teacher() {
        var teacher = new Teacher();
        teacher.setFullName("Giáo viên thử nghiệm");
        teacher.setEmail(UUID.randomUUID() + "@example.test");
        teacher.setPasswordHash("unused");
        return teachers.saveAndFlush(teacher).getId();
    }
}
