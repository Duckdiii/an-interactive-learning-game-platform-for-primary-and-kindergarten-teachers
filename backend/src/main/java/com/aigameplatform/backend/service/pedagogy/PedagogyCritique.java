package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.service.validation.ValidationError;
import java.util.List;

/**
 * Kết quả phản biện sư phạm độc lập của Pedagogy Critic (SRS B.8.2 & Mục 4.4).
 * Các lỗi mức {@link Severity#ERROR} được trả về vòng tự sửa (tối đa 2 lượt); mức {@link Severity#WARN}
 * chỉ cảnh báo tham khảo cho giáo viên xem xét.
 */
public record PedagogyCritique(
        Verdict verdict,
        List<CritiqueIssue> issues,
        String reviewerModel) {

    public enum Verdict {
        PASS,
        WARN,
        FAIL
    }

    public enum Severity {
        ERROR,
        WARN
    }

    public record CritiqueIssue(
            String path,
            Severity severity,
            String ruleCode,
            String message) {
    }

    public PedagogyCritique {
        verdict = verdict == null ? Verdict.PASS : verdict;
        issues = issues == null ? List.of() : List.copyOf(issues);
        reviewerModel = reviewerModel == null ? "deterministic" : reviewerModel;
    }

    public static PedagogyCritique fromIssues(List<CritiqueIssue> issues, String reviewerModel) {
        List<CritiqueIssue> safe = issues == null ? List.of() : List.copyOf(issues);
        boolean hasError = safe.stream().anyMatch(i -> i.severity() == Severity.ERROR);
        boolean hasWarn = safe.stream().anyMatch(i -> i.severity() == Severity.WARN);
        Verdict v = hasError ? Verdict.FAIL : (hasWarn ? Verdict.WARN : Verdict.PASS);
        return new PedagogyCritique(v, safe, reviewerModel);
    }

    public List<ValidationError> blockingErrors() {
        return issues.stream()
                .filter(i -> i.severity() == Severity.ERROR)
                .map(i -> new ValidationError(
                        i.path() == null || i.path().isBlank() ? "$" : i.path(),
                        i.message()))
                .toList();
    }
}
