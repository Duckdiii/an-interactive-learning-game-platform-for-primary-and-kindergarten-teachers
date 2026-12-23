package com.aigameplatform.backend.service.feedback;

import com.aigameplatform.backend.dto.admin.PageResultDto;
import com.aigameplatform.backend.dto.feedback.FeedbackDtos;
import com.aigameplatform.backend.entity.UserFeedback;
import com.aigameplatform.backend.entity.enums.FeedbackCategory;
import com.aigameplatform.backend.entity.enums.FeedbackStatus;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.exception.RateLimitedException;
import com.aigameplatform.backend.repository.TeacherRepository;
import com.aigameplatform.backend.repository.UserFeedbackRepository;
import com.aigameplatform.backend.service.media.MediaStorageService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserFeedbackService {
    private static final Duration SUBMISSION_WINDOW = Duration.ofMinutes(10);
    private static final int MAX_SUBMISSIONS = 5;
    private static final int PAGE_SIZE = 20;

    private final UserFeedbackRepository feedback;
    private final TeacherRepository teachers;
    private final Clock clock;
    private final MediaStorageService media;

    public UserFeedbackService(UserFeedbackRepository feedback, TeacherRepository teachers, Clock clock,
            MediaStorageService media) {
        this.feedback = feedback;
        this.teachers = teachers;
        this.clock = clock;
        this.media = media;
    }

    @Transactional
    public FeedbackDtos.Receipt submit(String teacherId, FeedbackDtos.Input input) {
        // Serialize retries and rate-limit checks across concurrent requests for the same teacher.
        teachers.findProfileForUpdate(teacherId).orElseThrow(() ->
                new ApiException(ErrorCode.FORBIDDEN, "Chỉ giáo viên mới có thể gửi góp ý"));
        String message = input.message().strip();
        var category = FeedbackCategory.valueOf(input.category());
        Integer rating = input.rating() == null ? null : input.rating().intValueExact();
        // Chỉ nhận ảnh đã qua /api/media/upload (đã kiểm duyệt), để admin không tải đường dẫn lạ.
        if (!input.imageUrls().stream().allMatch(media::isUploadedImage)) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Ảnh đính kèm không hợp lệ. Vui lòng chọn lại ảnh.");
        }
        var existing = feedback.findByTeacherIdAndRequestId(teacherId, input.requestId());
        if (existing.isPresent()) {
            var sent = existing.get();
            if (sent.getCategory() != category || !sent.getMessage().equals(message)
                    || !Objects.equals(sent.getRating(), rating) || !sent.getImageUrls().equals(input.imageUrls())
                    || sent.isFromTeacher() != input.fromTeacher()) {
                throw new ApiException(ErrorCode.CONFLICT, "Mã gửi đã được dùng cho góp ý khác");
            }
            return new FeedbackDtos.Receipt(sent.getId(), sent.getCreatedAt());
        }

        Instant now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        if (feedback.countByTeacherIdAndCreatedAtAfter(teacherId, now.minus(SUBMISSION_WINDOW)) >= MAX_SUBMISSIONS) {
            throw new RateLimitedException("Bạn đã gửi 5 góp ý trong 10 phút. Vui lòng thử lại sau.", SUBMISSION_WINDOW.toSeconds());
        }
        var sent = feedback.save(new UserFeedback(teacherId, input.requestId(), category, message, rating, input.imageUrls(),
                input.fromTeacher(), now));
        return new FeedbackDtos.Receipt(sent.getId(), sent.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public PageResultDto<FeedbackDtos.Item> list(FeedbackCategory category, FeedbackStatus status, int page) {
        var ordered = PageRequest.of(page, PAGE_SIZE, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        var result = feedback.findFiltered(category, status, ordered);
        var items = result.map(item -> new FeedbackDtos.Item(item.getId(), item.getCategory(), item.getMessage(),
                item.getRating(), item.getStatus(), item.getCreatedAt(), List.copyOf(item.getImageUrls()),
                item.isFromTeacher())).getContent();
        return new PageResultDto<>(result.getNumber(), result.getSize(), result.getTotalElements(),
                result.getTotalPages(), items);
    }

    @Transactional
    public void updateStatus(UUID id, FeedbackStatus status) {
        var item = feedback.findById(id).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "Không tìm thấy góp ý"));
        item.updateStatus(status);
    }
}
