package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.service.validation.ValidationError;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Kiểm tra xác định bản thiết kế trò chơi (GDD) trong mili-giây trước khi gọi AI sinh game (Phụ lục B.1):
 * - Mẫu cơ chế tồn tại trong {@link PatternBank}, khớp loại game, môn học và khối lớp.
 * - Tích hợp nội tại (Intrinsic Integration): có đủ hành động chơi ({@code playerAction}) và hành động học ({@code learningAction}).
 * - Nhất quán phân loại nhóm A–D (nhóm D phải có giải thích {@code unsupported} và loại game thay thế hợp lệ).
 * - Không vi phạm lỗi cứng ({@code ERROR}) trong {@link AgeProfileChecker}.
 */
public class GameDesignPlanValidator {

    private final PatternBank patternBank;
    private final AgeProfileChecker ageChecker;

    public GameDesignPlanValidator(PatternBank patternBank, AgeProfileChecker ageChecker) {
        this.patternBank = Objects.requireNonNull(patternBank, "patternBank is required");
        this.ageChecker = Objects.requireNonNull(ageChecker, "ageChecker is required");
    }

    public record PlanValidationResult(
            boolean valid,
            List<ValidationError> errors,
            List<AgeProfileChecker.AgeRuleFinding> warnings) {
    }

    public PlanValidationResult validate(GameDesignPlan plan) {
        Objects.requireNonNull(plan, "plan is required");
        List<ValidationError> errors = new ArrayList<>();

        if (plan.subject() == null) {
            errors.add(new ValidationError("$.subject", "Thiếu môn học trong bản thiết kế"));
        }
        if (plan.gradeLevel() == null) {
            errors.add(new ValidationError("$.gradeLevel", "Thiếu khối lớp trong bản thiết kế"));
        }
        if (plan.gameType() == null) {
            errors.add(new ValidationError("$.gameType", "Thiếu loại game trong bản thiết kế"));
        }
        if (plan.requestGroup() == null) {
            errors.add(new ValidationError("$.requestGroup", "Thiếu phân loại nhóm A–D"));
        }

        // 1. Kiểm tra mẫu trong Pattern Bank và độ tương thích môn/lớp.
        PatternBank.GamePattern pattern = patternBank.findById(plan.patternId()).orElse(null);
        if (pattern == null) {
            errors.add(new ValidationError("$.patternId", "Mẫu cơ chế không tồn tại trong Pattern Bank: " + plan.patternId()));
        } else {
            if (plan.gameType() != null && pattern.gameType() != plan.gameType()) {
                errors.add(new ValidationError("$.patternId",
                        "Mẫu " + pattern.id() + " thuộc loại " + pattern.gameType() + ", không khớp " + plan.gameType()));
            }
            if (plan.subject() != null && !pattern.subjects().contains(plan.subject())) {
                errors.add(new ValidationError("$.subject",
                        "Mẫu " + pattern.id() + " chưa hỗ trợ môn " + plan.subject()));
            }
            if (plan.gradeLevel() != null && !pattern.gradeLevels().contains(plan.gradeLevel())) {
                errors.add(new ValidationError("$.gradeLevel",
                        "Mẫu " + pattern.id() + " không phù hợp với khối lớp " + plan.gradeLevel()));
            }
        }

        // 2. Kiểm tra nguyên lý Tích hợp nội tại (Phụ lục B.1).
        if (plan.playerAction() == null || plan.playerAction().isBlank()) {
            errors.add(new ValidationError("$.playerAction", "Thiếu thao tác chơi (playerAction) cho tích hợp nội tại"));
        }
        if (plan.learningAction() == null || plan.learningAction().isBlank()) {
            errors.add(new ValidationError("$.learningAction", "Thiếu hành động học (learningAction) cho tích hợp nội tại"));
        }

        // 3. Kiểm tra nhất quán phân loại nhóm A–D (Mục 5.3) và số câu hợp lệ.
        if (plan.estimatedQuestionCount() < 1) {
            errors.add(new ValidationError("$.estimatedQuestionCount", "Số câu dự kiến phải lớn hơn 0"));
        }
        if ((plan.requestGroup() == RequestGroup.A || plan.requestGroup() == RequestGroup.B)
                && plan.gameType() == GameType.CUSTOM) {
            errors.add(new ValidationError("$.requestGroup", "Loại game CUSTOM phải thuộc nhóm C hoặc nhóm D"));
        }
        if (plan.requestGroup() == RequestGroup.C && plan.gameType() != GameType.CUSTOM) {
            errors.add(new ValidationError("$.requestGroup", "Nhóm C phải dùng cơ chế tổ hợp CPF (CUSTOM)"));
        }
        if (plan.requestGroup() == RequestGroup.D) {
            if (plan.unsupported().isEmpty()) {
                errors.add(new ValidationError("$.unsupported", "Nhóm D bắt buộc ghi rõ phần chưa hỗ trợ và phương án thay thế"));
            } else {
                for (int i = 0; i < plan.unsupported().size(); i++) {
                    var item = plan.unsupported().get(i);
                    if (item == null || item.need() == null || item.need().isBlank()
                            || item.fallback() == null || item.fallback().isBlank()) {
                        errors.add(new ValidationError("$.unsupported[" + i + "]",
                                "Mỗi mục unsupported phải ghi rõ cả need và fallback"));
                    }
                }
            }
        }
        if (plan.requestGroup() != RequestGroup.D && !plan.unsupported().isEmpty()) {
            errors.add(new ValidationError("$.requestGroup", "Có yêu cầu chưa hỗ trợ nhưng chưa xếp vào nhóm D"));
        }

        // 4. Kiểm tra hồ sơ lứa tuổi dùng chung và nhất quán tier / uiFrame.
        List<AgeProfileChecker.AgeRuleFinding> warnings = new ArrayList<>();
        if (plan.gradeLevel() != null) {
            AgeProfile expectedProfile = ageChecker.catalog().forGrade(plan.gradeLevel());
            if (plan.ageTier() != null && plan.ageTier() != expectedProfile.tier()) {
                errors.add(new ValidationError("$.ageTier",
                        "ageTier " + plan.ageTier() + " không khớp khối lớp " + plan.gradeLevel()));
            }
            String expectedFrame = ageChecker.catalog().uiFrame(plan.gradeLevel());
            if (plan.uiFrame() != null && !plan.uiFrame().isBlank() && !expectedFrame.equals(plan.uiFrame())) {
                errors.add(new ValidationError("$.uiFrame",
                        "uiFrame " + plan.uiFrame() + " không khớp khối lớp " + plan.gradeLevel()));
            }
            for (var finding : ageChecker.checkPlan(plan)) {
                if (finding.severity() == AgeProfileChecker.Severity.ERROR) {
                    errors.add(new ValidationError(finding.path(), finding.message()));
                } else {
                    warnings.add(finding);
                }
            }
        }

        return new PlanValidationResult(errors.isEmpty(), List.copyOf(errors), List.copyOf(warnings));
    }
}
