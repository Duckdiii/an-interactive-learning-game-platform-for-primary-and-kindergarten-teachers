package com.aigameplatform.backend.service.pedagogy;

import com.aigameplatform.backend.dto.dsl.GameDsl;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Bộ kiểm tra xác định (deterministic) áp cùng một {@link AgeProfileCatalog} lên:
 * (1) Game DSL, (2) Game CPF v2.0.0 và (3) Bản thiết kế trò chơi (GDD).
 *
 * <p>Phân tách rõ mức {@link Severity#ERROR} (chặn cứng vi phạm an toàn/khả năng chơi của lứa tuổi)
 * và {@link Severity#WARNING} (cảnh báo sư phạm cho Critic / giáo viên xem xét).
 */
public class AgeProfileChecker {

    public enum Severity {
        ERROR,
        WARNING
    }

    public record AgeRuleFinding(
            String path,
            Severity severity,
            String ruleCode,
            String message,
            String ageTier) {
    }

    private final AgeProfileCatalog catalog;
    private final JsonMapper mapper;

    public AgeProfileChecker(AgeProfileCatalog catalog, JsonMapper mapper) {
        this.catalog = Objects.requireNonNull(catalog, "catalog is required");
        this.mapper = Objects.requireNonNull(mapper, "mapper is required");
    }

    /** Kiểm tra game DSL (10 loại game) dựa trên cây JSON (không rẽ nhánh theo enum GameType). */
    public List<AgeRuleFinding> checkDsl(GameDsl game) {
        Objects.requireNonNull(game, "game is required");
        GradeLevel grade = game.metadata() != null ? game.metadata().gradeLevel() : null;
        if (grade == null) return List.of();
        AgeProfile profile = catalog.forGrade(grade);
        JsonNode root = mapper.valueToTree(game);
        List<AgeRuleFinding> findings = new ArrayList<>();

        JsonNode questions = root.path("questions");
        if (!questions.isArray()) return findings;

        int qCount = questions.size();
        if (qCount < profile.pacing().recommendedMinQuestions()
                || qCount > profile.pacing().recommendedMaxQuestions()) {
            findings.add(new AgeRuleFinding(
                    "$.questions",
                    Severity.WARNING,
                    "AGE_QUESTION_COUNT_OUT_OF_RANGE",
                    "Số câu (" + qCount + ") nằm ngoài khung khuyến nghị "
                            + profile.pacing().recommendedMinQuestions() + "–"
                            + profile.pacing().recommendedMaxQuestions() + " cho " + profile.label(),
                    profile.tier().name()));
        }

        for (int i = 0; i < questions.size(); i++) {
            JsonNode q = questions.get(i);
            String qPath = "$.questions[" + i + "]";

            checkPromptLength(q, qPath, "questionText", profile, findings);
            checkPromptLength(q, qPath, "instruction", profile, findings);
            checkPromptLength(q, qPath, "sentenceTemplate", profile, findings);

            if (profile.reading().autoReadRequired()) {
                String audio = q.path("audioText").asString("");
                if (audio.isBlank()) {
                    findings.add(new AgeRuleFinding(
                            qPath + ".audioText",
                            Severity.WARNING,
                            "AGE_PRESCHOOL_MISSING_AUDIO",
                            "Mầm non nên có audioText để tự đọc hướng dẫn cho trẻ chưa biết đọc",
                            profile.tier().name()));
                }
            }

            checkChoicesArray(q.path("options"), qPath + ".options", "text", profile, findings);
            checkChoicesArray(q.path("items"), qPath + ".items", "text", profile, findings);
            JsonNode distractors = q.path("distractors");
            JsonNode correct = q.path("correct");
            if (distractors.isArray()) {
                int totalChoices = distractors.size() + (correct.isObject() ? 1 : 0);
                if (totalChoices > profile.cognitive().recommendedMaxChoices()) {
                    findings.add(new AgeRuleFinding(
                            qPath + ".distractors",
                            Severity.WARNING,
                            "AGE_TOO_MANY_CHOICES",
                            "Tổng số lựa chọn (" + totalChoices + ") vượt khuyến nghị "
                                    + profile.cognitive().recommendedMaxChoices() + " cho " + profile.label(),
                            profile.tier().name()));
                }
                if (correct.isObject()) {
                    checkOptionWordCount(correct.path("text").asString(""), qPath + ".correct.text", profile, findings);
                }
                for (int j = 0; j < distractors.size(); j++) {
                    checkOptionWordCount(distractors.get(j).path("text").asString(""),
                            qPath + ".distractors[" + j + "].text", profile, findings);
                }
            }

            JsonNode pairs = q.path("pairs");
            if (pairs.isArray()) {
                if (pairs.size() > profile.cognitive().maxPairsPerQuestion()) {
                    findings.add(new AgeRuleFinding(
                            qPath + ".pairs",
                            Severity.WARNING,
                            "AGE_TOO_MANY_PAIRS",
                            "Số cặp (" + pairs.size() + ") vượt mức khuyến nghị "
                                    + profile.cognitive().maxPairsPerQuestion() + " cho " + profile.label(),
                            profile.tier().name()));
                }
                for (int j = 0; j < pairs.size(); j++) {
                    JsonNode pair = pairs.get(j);
                    checkOptionWordCount(pair.path("left").path("text").asString(""),
                            qPath + ".pairs[" + j + "].left.text", profile, findings);
                    checkOptionWordCount(pair.path("right").path("text").asString(""),
                            qPath + ".pairs[" + j + "].right.text", profile, findings);
                    // MemoryCard dùng trường content.text thay vì left/right.
                    checkOptionWordCount(pair.path("content").path("text").asString(""),
                            qPath + ".pairs[" + j + "].content.text", profile, findings);
                    checkOptionWordCount(pair.path("match").path("text").asString(""),
                            qPath + ".pairs[" + j + "].match.text", profile, findings);
                }
            }
        }
        return findings;
    }

    /** Kiểm tra game CPF v2.0.0 theo cùng hồ sơ lứa tuổi dùng chung. */
    public List<AgeRuleFinding> checkCpf(JsonNode cpfGame) {
        if (cpfGame == null || !cpfGame.isObject()) return List.of();
        String gradeRaw = cpfGame.path("metadata").path("gradeLevel").asString("");
        if (gradeRaw.isBlank()) return List.of();
        GradeLevel grade;
        try {
            grade = GradeLevel.valueOf(gradeRaw);
        } catch (IllegalArgumentException ex) {
            return List.of();
        }
        AgeProfile profile = catalog.forGrade(grade);
        List<AgeRuleFinding> findings = new ArrayList<>();

        // 1. Tốc độ chuyển động: Mầm non chặn cứng FAST (ERROR).
        JsonNode entities = cpfGame.path("entities");
        int maxChoices = 0;
        int maxZones = 0;
        JsonNode rounds = cpfGame.path("content").path("rounds");
        if (rounds.isArray()) {
            int roundCount = rounds.size();
            if (roundCount < profile.pacing().recommendedMinQuestions()
                    || roundCount > profile.pacing().recommendedMaxQuestions()) {
                findings.add(new AgeRuleFinding(
                        "$.content.rounds",
                        Severity.WARNING,
                        "AGE_QUESTION_COUNT_OUT_OF_RANGE",
                        "Số màn (" + roundCount + ") ngoài khung khuyến nghị "
                                + profile.pacing().recommendedMinQuestions() + "–"
                                + profile.pacing().recommendedMaxQuestions() + " cho " + profile.label(),
                        profile.tier().name()));
            }
            for (int i = 0; i < rounds.size(); i++) {
                JsonNode round = rounds.get(i);
                String rPath = "$.content.rounds[" + i + "]";
                checkPromptLength(round, rPath, "prompt", profile, findings);
                JsonNode choices = round.path("choices");
                JsonNode zones = round.path("zones");
                if (choices.isArray()) {
                    maxChoices = Math.max(maxChoices, choices.size());
                    checkChoicesArray(choices, rPath + ".choices", "label", profile, findings);
                }
                if (zones.isArray()) {
                    maxZones = Math.max(maxZones, zones.size());
                }
            }
        }

        if (entities.isArray()) {
            int visible = 0;
            for (int i = 0; i < entities.size(); i++) {
                JsonNode entity = entities.get(i);
                String ePath = "$.entities[" + i + "]";
                if (!profile.interaction().allowFastMotion()
                        && "FAST".equals(entity.path("motion").path("speed").asString(""))) {
                    findings.add(new AgeRuleFinding(
                            ePath + ".motion.speed",
                            Severity.ERROR,
                            "AGE_PRESCHOOL_FAST_MOTION",
                            "Mầm non không dùng tốc độ FAST; dùng SLOW hoặc MEDIUM",
                            profile.tier().name()));
                }
                String bindTo = entity.path("bindTo").asString("");
                if ("choices".equals(bindTo)) visible += maxChoices;
                else if ("zones".equals(bindTo)) visible += maxZones;
                else visible += 1;
            }
            if (visible > 15) {
                findings.add(new AgeRuleFinding(
                        "$.entities",
                        Severity.ERROR,
                        "AGE_VISIBLE_ENTITIES_EXCEEDED",
                        "Quá nhiều vật hiển thị cùng lúc (" + visible + " > 15) vượt trần ngân sách hiển thị CPF",
                        profile.tier().name()));
            } else if (visible > profile.cognitive().maxVisibleEntities()) {
                // Trần khuyến nghị riêng cho Mầm non (12 vật): cảnh báo mức WARNING để không xung đột trần cứng 15 của Lớp 2 CPF.
                findings.add(new AgeRuleFinding(
                        "$.entities",
                        Severity.WARNING,
                        "AGE_VISIBLE_ENTITIES_ABOVE_RECOMMENDED",
                        "Số vật hiển thị cùng lúc (" + visible + ") vượt mức khuyến nghị "
                                + profile.cognitive().maxVisibleEntities() + " cho " + profile.label(),
                        profile.tier().name()));
            }
        }
        return findings;
    }

    /** Kiểm tra ngân sách câu hỏi và hành động trên bản thiết kế GDD trước khi sinh game. */
    public List<AgeRuleFinding> checkPlan(GameDesignPlan plan) {
        Objects.requireNonNull(plan, "plan is required");
        AgeProfile profile = catalog.forGrade(plan.gradeLevel());
        List<AgeRuleFinding> findings = new ArrayList<>();
        if (plan.estimatedQuestionCount() < profile.pacing().recommendedMinQuestions()
                || plan.estimatedQuestionCount() > profile.pacing().recommendedMaxQuestions()) {
            findings.add(new AgeRuleFinding(
                    "$.estimatedQuestionCount",
                    Severity.WARNING,
                    "AGE_QUESTION_COUNT_OUT_OF_RANGE",
                    "Số câu dự kiến (" + plan.estimatedQuestionCount() + ") ngoài khung khuyến nghị "
                            + profile.pacing().recommendedMinQuestions() + "–"
                            + profile.pacing().recommendedMaxQuestions() + " cho " + profile.label(),
                    profile.tier().name()));
        }
        return findings;
    }

    private static void checkPromptLength(
            JsonNode parent, String parentPath, String field, AgeProfile profile, List<AgeRuleFinding> findings) {
        String text = parent.path(field).asString("");
        if (text.isBlank()) return;
        int words = countWords(text);
        if (words > profile.reading().maxWordsPerPrompt()) {
            findings.add(new AgeRuleFinding(
                    parentPath + "." + field,
                    Severity.WARNING,
                    "AGE_PROMPT_TOO_LONG",
                    "Độ dài câu (" + words + " từ) vượt khuyến nghị "
                            + profile.reading().maxWordsPerPrompt() + " từ cho " + profile.label(),
                    profile.tier().name()));
        }
    }

    private static void checkChoicesArray(
            JsonNode array, String path, String labelField, AgeProfile profile, List<AgeRuleFinding> findings) {
        if (!array.isArray()) return;
        if (array.size() > profile.cognitive().recommendedMaxChoices()) {
            findings.add(new AgeRuleFinding(
                    path,
                    Severity.WARNING,
                    "AGE_TOO_MANY_CHOICES",
                    "Số lựa chọn (" + array.size() + ") vượt khuyến nghị "
                            + profile.cognitive().recommendedMaxChoices() + " cho " + profile.label(),
                    profile.tier().name()));
        }
        for (int j = 0; j < array.size(); j++) {
            JsonNode item = array.get(j);
            String text = item.isString() ? item.asString("") : item.path(labelField).asString("");
            checkOptionWordCount(text, path + "[" + j + "]", profile, findings);
        }
    }

    private static void checkOptionWordCount(
            String text, String path, AgeProfile profile, List<AgeRuleFinding> findings) {
        if (text == null || text.isBlank()) return;
        int words = countWords(text);
        if (words > profile.reading().maxWordsPerOption()) {
            findings.add(new AgeRuleFinding(
                    path,
                    Severity.WARNING,
                    "AGE_OPTION_TOO_LONG",
                    "Nhãn lựa chọn (" + words + " từ) vượt khuyến nghị "
                            + profile.reading().maxWordsPerOption() + " từ cho " + profile.label(),
                    profile.tier().name()));
        }
    }

    static int countWords(String text) {
        if (text == null || text.isBlank()) return 0;
        String trimmed = text.trim();
        return trimmed.split("\\s+").length;
    }

    public AgeProfileCatalog catalog() {
        return catalog;
    }
}
