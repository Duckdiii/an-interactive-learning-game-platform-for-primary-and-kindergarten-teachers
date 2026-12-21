package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.entity.enums.GradeLevel;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import tools.jackson.databind.json.JsonMapper;

/**
 * Kho hồ sơ lứa tuổi dùng chung nạp từ {@code /pedagogy/age-profiles.json}.
 * Đảm bảo mọi {@link GradeLevel} đều ánh xạ duy nhất tới 1 hồ sơ luật và 1 khung giao diện (Bé / Học sinh).
 */
public final class AgeProfileCatalog {

    public static final String RESOURCE_PATH = "/pedagogy/age-profiles.json";
    private static volatile AgeProfileCatalog defaultInstance;

    private record CatalogFile(String version, String source, List<AgeProfile> profiles) {
    }

    private final String version;
    private final String source;
    private final List<AgeProfile> profiles;
    private final Map<GradeLevel, AgeProfile> byGrade;

    public AgeProfileCatalog(JsonMapper mapper) {
        Objects.requireNonNull(mapper, "JsonMapper is required");
        CatalogFile file = load(mapper);
        if (file == null || file.profiles() == null || file.profiles().isEmpty()) {
            throw new IllegalStateException("Age profile catalog is empty: " + RESOURCE_PATH);
        }
        Map<GradeLevel, AgeProfile> index = new EnumMap<>(GradeLevel.class);
        for (AgeProfile profile : file.profiles()) {
            validateProfile(profile);
            for (GradeLevel grade : profile.gradeLevels()) {
                if (index.putIfAbsent(grade, profile) != null) {
                    throw new IllegalStateException("Duplicate age profile for grade " + grade);
                }
            }
        }
        for (GradeLevel grade : GradeLevel.values()) {
            if (!index.containsKey(grade)) {
                throw new IllegalStateException("Missing age profile for grade " + grade);
            }
        }
        this.version = file.version();
        this.source = file.source();
        this.profiles = List.copyOf(file.profiles());
        this.byGrade = Map.copyOf(index);
    }

    /** Bản dùng chung mặc định cho các hàm tĩnh hoặc constructor tương thích ngược. */
    public static AgeProfileCatalog defaultInstance() {
        AgeProfileCatalog current = defaultInstance;
        if (current == null) {
            synchronized (AgeProfileCatalog.class) {
                current = defaultInstance;
                if (current == null) {
                    current = new AgeProfileCatalog(new JsonMapper());
                    defaultInstance = current;
                }
            }
        }
        return current;
    }

    private static CatalogFile load(JsonMapper mapper) {
        try (InputStream in = AgeProfileCatalog.class.getResourceAsStream(RESOURCE_PATH)) {
            if (in == null) {
                throw new IllegalStateException("Missing age profile resource: " + RESOURCE_PATH);
            }
            return mapper.readValue(in, CatalogFile.class);
        } catch (IOException ex) {
            throw new UncheckedIOException("Cannot read age profile catalog: " + RESOURCE_PATH, ex);
        }
    }

    private static void validateProfile(AgeProfile profile) {
        if (profile == null || profile.tier() == null || profile.gradeLevels() == null || profile.gradeLevels().isEmpty()
                || profile.reading() == null || profile.interaction() == null
                || profile.pacing() == null || profile.cognitive() == null) {
            throw new IllegalStateException("Incomplete age profile definition in " + RESOURCE_PATH);
        }
        if (profile.reading().maxWordsPerPrompt() < 1 || profile.reading().maxWordsPerOption() < 1) {
            throw new IllegalStateException("Invalid reading limits in age profile " + profile.tier());
        }
        if (profile.cognitive().recommendedMaxChoices() < 2
                || profile.cognitive().hardMaxChoices() < profile.cognitive().recommendedMaxChoices()
                || profile.cognitive().maxVisibleEntities() < 1) {
            throw new IllegalStateException("Invalid cognitive limits in age profile " + profile.tier());
        }
        if (profile.pacing().recommendedMinQuestions() < 1
                || profile.pacing().recommendedMaxQuestions() < profile.pacing().recommendedMinQuestions()
                || profile.pacing().maxPlayMinutes() < 1) {
            throw new IllegalStateException("Invalid pacing limits in age profile " + profile.tier());
        }
    }

    public AgeProfile forGrade(GradeLevel gradeLevel) {
        Objects.requireNonNull(gradeLevel, "gradeLevel is required");
        AgeProfile profile = byGrade.get(gradeLevel);
        if (profile == null) {
            throw new IllegalStateException("No age profile registered for " + gradeLevel);
        }
        return profile;
    }

    /** Ánh xạ khung giao diện theo Phụ lục B.3: Mầm non + Lớp 1 -> LITTLE (Bé), Lớp 2–5 -> STUDENT (Học sinh). */
    public String uiFrame(GradeLevel gradeLevel) {
        Objects.requireNonNull(gradeLevel, "gradeLevel is required");
        return (gradeLevel == GradeLevel.KINDERGARTEN || gradeLevel == GradeLevel.GRADE_1) ? "LITTLE" : "STUDENT";
    }

    /** Tỉ lệ nới vùng chạm nhất quán với khung giao diện Bé (1.5 cho Mầm non & Lớp 1) và Học sinh (1.0 cho Lớp 2–5). */
    public double hitboxScale(GradeLevel gradeLevel) {
        Objects.requireNonNull(gradeLevel, "gradeLevel is required");
        return "LITTLE".equals(uiFrame(gradeLevel)) ? 1.5 : 1.0;
    }

    /** Hệ số nhân thời gian theo khối lớp (Mầm non 1.5, Lớp 1 1.25, Lớp 2–5 1.0), nhất quán với GameDefaults. */
    public double timeMultiplier(GradeLevel gradeLevel) {
        Objects.requireNonNull(gradeLevel, "gradeLevel is required");
        return switch (gradeLevel) {
            case KINDERGARTEN -> 1.5;
            case GRADE_1 -> 1.25;
            default -> 1.0;
        };
    }

    /** Hướng dẫn súc tích đưa vào prompt của Planner và Generator để thống nhất luật độ tuổi. */
    public String promptGuidance(GradeLevel gradeLevel) {
        AgeProfile p = forGrade(gradeLevel);
        StringBuilder sb = new StringBuilder();
        sb.append("HỒ SƠ LỨA TUỔI (").append(p.label()).append(", khung ").append(uiFrame(gradeLevel)).append("): ");
        sb.append(p.reading().promptRule());
        sb.append(" Nên có ").append(p.pacing().recommendedMinQuestions())
                .append("–").append(p.pacing().recommendedMaxQuestions()).append(" câu/màn, ")
                .append("khuyến nghị tối đa ").append(p.cognitive().recommendedMaxChoices()).append(" lựa chọn mỗi câu, ")
                .append("tối đa ").append(p.cognitive().maxVisibleEntities()).append(" vật hiển thị cùng lúc");
        if (!p.interaction().allowFastMotion()) {
            sb.append(", không dùng chuyển động tốc độ FAST");
        }
        if (!p.pacing().allowCountdownTimer()) {
            sb.append(", không tạo áp lực đếm ngược/mất mạng");
        }
        sb.append(".");
        return sb.toString();
    }

    public String version() {
        return version;
    }

    public String source() {
        return source;
    }

    public List<AgeProfile> profiles() {
        return profiles;
    }
}
