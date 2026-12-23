package com.aigameplatform.backend.service.validation.ai;

import com.aigameplatform.backend.dto.dsl.ai.AiGameOutput;
import com.aigameplatform.backend.dto.dsl.ai.VisualClozeAiOutput;
import com.aigameplatform.backend.service.validation.ValidationError;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Giáo viên chép đoạn văn vào ý tưởng thì câu điền khuyết phải trích từ đoạn đó. Chỉ dùng ở lần sinh đầu: khi sửa game,
 * ý tưởng còn lại trong metadata đã bị cắt ngắn. Frontend (understandingIdea.ts) nhận đoạn văn theo cùng quy tắc.
 */
public final class TeacherPassage {

    // Ghép đúng cặp ngoặc, để phần chữ nằm giữa hai cụm trong ngoặc không bị coi là đoạn văn.
    private static final Pattern KEPT = Pattern.compile("«([^»]*)»");
    private static final Pattern QUOTED = Pattern.compile("\"([^\"]*)\"|“([^”]*)”");
    private static final Pattern LABELLED = Pattern.compile(
            "(?:(?<![^\\n])\\s*đoạn văn|đoạn văn (?:cho sẵn|sau(?: đây)?|dưới đây|giữ nguyên))[^:\\n]{0,40}:\\s*([\\s\\S]{40,}?)(?:\\n\\s*\\n|$)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern TWO_SENTENCES = Pattern.compile("[.!?…][\\s\\S]+[.!?…]");
    private static final Pattern BLANK = Pattern.compile("_{2,}|\\(\\d+\\)|\\.{3,}|…");
    /** Khối số liệu lớp do ReviewSeedService nối vào ý tưởng, không phải lời giáo viên. */
    private static final String CLASS_DATA = "[Dữ liệu kết quả lớp";

    private TeacherPassage() {
    }

    public static List<ValidationError> check(String idea, AiGameOutput output) {
        if (!(output instanceof VisualClozeAiOutput cloze)) return List.of();
        var passage = find(idea);
        if (passage.isEmpty()) return List.of();
        var errors = new ArrayList<ValidationError>();
        for (int i = 0; i < cloze.questions().size(); i++) {
            var question = cloze.questions().get(i);
            if (question.sentenceTemplate() == null || question.correctAnswer() == null) continue;
            if (!comesFrom(passage.get(), question.sentenceTemplate(), question.correctAnswer()))
                errors.add(new ValidationError("$.questions[" + i + "].sentenceTemplate",
                        "Câu này không có trong đoạn văn giáo viên cho; trích nguyên một câu của đoạn, chỉ thay đáp án bằng ___"));
        }
        return errors;
    }

    static Optional<String> find(String idea) {
        String text = Normalizer.normalize(idea, Normalizer.Form.NFC);
        int data = text.indexOf(CLASS_DATA);
        if (data >= 0) text = text.substring(0, data);
        for (Pattern pattern : List.of(KEPT, QUOTED, LABELLED)) {
            Matcher matcher = pattern.matcher(text);
            while (matcher.find()) {
                String found = matcher.group(1) != null ? matcher.group(1) : matcher.group(2);
                if (found.length() >= 40 && TWO_SENTENCES.matcher(found).find()) return Optional.of(found);
            }
        }
        return Optional.empty();
    }

    private static boolean comesFrom(String passage, String template, String answer) {
        // Đoạn đã đục sẵn chỗ trống thì không chứa đáp án: chỉ so các phần quanh chỗ trống.
        if (BLANK.matcher(passage).find()) {
            String around = Arrays.stream(template.split("_{3,}")).map(TeacherPassage::words).filter(part -> !part.isEmpty())
                    .map(Pattern::quote).collect(Collectors.joining(".{0,30}?"));
            return Pattern.compile(around).matcher(words(passage)).find();
        }
        String filled = template.replaceAll("_{3,}", Matcher.quoteReplacement(answer));
        return (" " + words(passage) + " ").contains(" " + words(filled) + " ");
    }

    private static String words(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFC).toLowerCase(Locale.ROOT)
                .replaceAll("[^\\p{L}\\p{M}\\p{N}]+", " ").strip();
    }
}
