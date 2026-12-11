package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import com.aigameplatform.backend.entity.enums.Subject;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.text.Normalizer;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ngân hàng mẫu cơ chế chơi (Pattern Bank - Phụ lục B.2, Dinh_huong_de_tai.md).
 * Nạp 16 mẫu đã tuyển chọn (10 cơ chế DSL mức 1–2 + 6 mẫu tổ hợp CPF mức 3), lọc theo môn/lớp/từ khóa kỹ năng
 * để cấp cho Planner và kiểm tra bản thiết kế GDD.
 */
public final class PatternBank {

    public static final String RESOURCE_PATH = "/pedagogy/pattern-bank.json";
    private static volatile PatternBank defaultInstance;

    public record IntrinsicIntegration(String playerAction, String learningAction) {
    }

    public record ParameterBounds(int minQuestions, int maxQuestions, int minChoices, int maxChoices) {
    }

    public record GamePattern(
            String id,
            String name,
            GameType gameType,
            int generationLevel,
            String bloomLevel,
            List<Subject> subjects,
            List<GradeLevel> gradeLevels,
            List<String> skills,
            String contentForm,
            IntrinsicIntegration intrinsicIntegration,
            List<String> cpfPrimitives,
            ParameterBounds parameterBounds,
            String avoidWhen,
            String exampleSummary) {
    }

    private record BankFile(String version, String source, List<GamePattern> patterns) {
    }

    private final String version;
    private final String source;
    private final List<GamePattern> patterns;
    private final Map<String, GamePattern> byId;

    public PatternBank(JsonMapper mapper) {
        Objects.requireNonNull(mapper, "JsonMapper is required");
        BankFile file = load(mapper);
        if (file == null || file.patterns() == null || file.patterns().isEmpty()) {
            throw new IllegalStateException("Pattern bank is empty: " + RESOURCE_PATH);
        }
        Set<String> ids = new HashSet<>();
        Set<GameType> coveredTypes = EnumSet.noneOf(GameType.class);
        for (GamePattern pattern : file.patterns()) {
            validatePattern(pattern);
            if (!ids.add(pattern.id())) {
                throw new IllegalStateException("Duplicate pattern id: " + pattern.id());
            }
            coveredTypes.add(pattern.gameType());
        }
        for (GameType type : GameType.values()) {
            if (!coveredTypes.contains(type)) {
                throw new IllegalStateException("Pattern bank does not cover GameType " + type);
            }
        }
        this.version = file.version();
        this.source = file.source();
        this.patterns = List.copyOf(file.patterns());
        this.byId = this.patterns.stream().collect(Collectors.toUnmodifiableMap(GamePattern::id, Function.identity()));
    }

    public static PatternBank defaultInstance() {
        PatternBank current = defaultInstance;
        if (current == null) {
            synchronized (PatternBank.class) {
                current = defaultInstance;
                if (current == null) {
                    current = new PatternBank(new JsonMapper());
                    defaultInstance = current;
                }
            }
        }
        return current;
    }

    private static BankFile load(JsonMapper mapper) {
        try (InputStream in = PatternBank.class.getResourceAsStream(RESOURCE_PATH)) {
            if (in == null) {
                throw new IllegalStateException("Missing pattern bank resource: " + RESOURCE_PATH);
            }
            return mapper.readValue(in, BankFile.class);
        } catch (IOException ex) {
            throw new UncheckedIOException("Cannot read pattern bank: " + RESOURCE_PATH, ex);
        }
    }

    private static void validatePattern(GamePattern p) {
        if (p == null || blank(p.id()) || blank(p.name()) || p.gameType() == null
                || p.generationLevel() < 1 || p.generationLevel() > 3
                || blank(p.bloomLevel())
                || p.subjects() == null || p.subjects().isEmpty()
                || p.gradeLevels() == null || p.gradeLevels().isEmpty()
                || p.intrinsicIntegration() == null
                || blank(p.intrinsicIntegration().playerAction())
                || blank(p.intrinsicIntegration().learningAction())
                || p.parameterBounds() == null
                || p.parameterBounds().minQuestions() < 1
                || p.parameterBounds().maxQuestions() < p.parameterBounds().minQuestions()
                || p.parameterBounds().minChoices() < 1
                || p.parameterBounds().maxChoices() < p.parameterBounds().minChoices()) {
            throw new IllegalStateException("Invalid pattern entry in " + RESOURCE_PATH + ": " + (p == null ? "null" : p.id()));
        }
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    public Optional<GamePattern> findById(String id) {
        return id == null ? Optional.empty() : Optional.ofNullable(byId.get(id));
    }

    public List<GamePattern> findByGameType(GameType type) {
        if (type == null) return List.of();
        return patterns.stream().filter(p -> p.gameType() == type).toList();
    }

    /**
     * Lọc mẫu cơ chế theo môn, lớp và điểm khớp từ khóa mô tả của giáo viên (Phụ lục B.2).
     * Kho hiện có 16 mục (< 30 mục), lọc xác định theo nhãn thay vì vector search.
     */
    public List<GamePattern> findCandidates(Subject subject, GradeLevel gradeLevel, String teacherDescription, int limit) {
        int maxResults = Math.max(1, limit);
        String normalizedText = normalize(teacherDescription);
        return patterns.stream()
                .filter(p -> subject == null || p.subjects().contains(subject))
                .filter(p -> gradeLevel == null || p.gradeLevels().contains(gradeLevel))
                .sorted(Comparator
                        .<GamePattern>comparingInt(p -> score(p, normalizedText)).reversed()
                        .thenComparingInt(GamePattern::generationLevel)
                        .thenComparing(GamePattern::id))
                .limit(maxResults)
                .toList();
    }

    /** Chọn mẫu tốt nhất khớp với {@code gameType}, ưu tiên chặt các mẫu hợp lệ với môn và khối lớp trước. */
    public Optional<GamePattern> selectBestPattern(
            GameType gameType, Subject subject, GradeLevel gradeLevel, String description) {
        if (gameType == null) return Optional.empty();
        String normalizedText = normalize(description);
        List<GamePattern> matchingType = patterns.stream()
                .filter(p -> p.gameType() == gameType)
                .toList();
        if (matchingType.isEmpty()) return Optional.empty();
        List<GamePattern> eligible = matchingType.stream()
                .filter(p -> subject == null || p.subjects().contains(subject))
                .filter(p -> gradeLevel == null || p.gradeLevels().contains(gradeLevel))
                .toList();
        List<GamePattern> pool = eligible.isEmpty() ? matchingType : eligible;
        return pool.stream()
                .sorted(Comparator
                        .<GamePattern>comparingInt(p -> score(p, normalizedText))
                        .reversed()
                        .thenComparing(GamePattern::id))
                .findFirst();
    }

    /** Định dạng danh sách mẫu cơ chế ứng viên đưa vào prompt Planner. */
    public String formatCandidatesForPrompt(Subject subject, GradeLevel gradeLevel, String teacherDescription, int limit) {
        List<GamePattern> candidates = findCandidates(subject, gradeLevel, teacherDescription, limit);
        if (candidates.isEmpty()) return "";
        StringBuilder sb = new StringBuilder("NGÂN HÀNG MẪU CƠ CHẾ PHÙ HỢP (Pattern Bank):\n");
        for (GamePattern p : candidates) {
            sb.append("- [").append(p.id()).append(" | ").append(p.gameType().name())
                    .append(" | Mức ").append(p.generationLevel())
                    .append(" | Bloom: ").append(p.bloomLevel()).append("] ")
                    .append(p.name()).append(": ")
                    .append(p.intrinsicIntegration().playerAction()).append(" -> ")
                    .append(p.intrinsicIntegration().learningAction()).append(". ")
                    .append(p.avoidWhen()).append("\n");
        }
        return sb.toString().trim();
    }

    private static int score(GamePattern pattern, String normalizedText) {
        if (normalizedText.isEmpty()) return 0;
        int score = 0;
        if (pattern.skills() != null) {
            for (String skill : pattern.skills()) {
                String normSkill = normalize(skill);
                if (!normSkill.isEmpty() && normalizedText.contains(normSkill)) {
                    score += 3;
                }
            }
        }
        String normName = normalize(pattern.name());
        if (!normName.isEmpty() && normalizedText.contains(normName)) {
            score += 2;
        }
        return score;
    }

    private static String normalize(String text) {
        if (text == null || text.isBlank()) return "";
        return Normalizer.normalize(text, Normalizer.Form.NFC)
                .toLowerCase(Locale.ROOT)
                .replaceAll("\\s+", " ")
                .trim();
    }

    public String version() {
        return version;
    }

    public String source() {
        return source;
    }

    public List<GamePattern> allPatterns() {
        return patterns;
    }
}
