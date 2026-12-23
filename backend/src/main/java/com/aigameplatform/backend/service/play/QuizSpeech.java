package com.aigameplatform.backend.service.play;

import com.aigameplatform.backend.entity.enums.Subject;
import com.aigameplatform.backend.entity.question.QuizQuestion;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import com.aigameplatform.backend.service.narration.ElevenLabsTtsClient;
import com.aigameplatform.backend.service.narration.SpeechLanguage;
import com.aigameplatform.backend.service.narration.ViettelTtsClient;
import java.util.StringJoiner;
import org.springframework.stereotype.Service;
import org.springframework.util.ConcurrentLruCache;

@Service
public class QuizSpeech {
    public record Source(boolean english, String text) { }

    private final ConcurrentLruCache<Source, byte[]> clips;

    public QuizSpeech(ViettelTtsClient vietnamese, ElevenLabsTtsClient english, PlayStartRateLimiter limiter) {
        // Only cache validated MP3s. Limit paid requests across all sessions on this instance.
        clips = new ConcurrentLruCache<>(128, source -> {
            limiter.acquire("quiz-tts");
            try {
                return source.english() ? english.synthesizeEnglish(source.text()).audio()
                        : vietnamese.synthesizeVietnamese(source.text()).audio();
            } catch (RuntimeException failure) {
                throw new ApiException(ErrorCode.NARRATION_UNAVAILABLE, "Quiz narration unavailable");
            }
        });
    }

    public byte[] audio(Source source) {
        return clips.get(source);
    }

    static Source source(QuizQuestion question, boolean english, String part) {
        String text;
        // Môn Tiếng Anh nhưng câu hoặc đáp án viết tiếng Việt thì đọc giọng Việt.
        english = english && SpeechLanguage.isEnglish(Subject.ENGLISH,
                "options".equals(part) ? String.join(" ", question.getOptions())
                        : String.valueOf(question.getText() == null || question.getText().isBlank() ? question.getAudioText() : question.getText()));
        if ("prompt".equals(part)) {
            text = question.getText();
            if (text == null || text.isBlank()) text = question.getAudioText();
        } else if ("options".equals(part)) {
            StringJoiner choices = new StringJoiner(" ");
            int index = 1;
            for (String option : question.getOptions()) {
                choices.add((english ? "Option " : "Đáp án ") + index++ + ": " + option + ".");
            }
            text = choices.toString();
        } else {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Invalid quiz audio part");
        }
        if (text == null || text.isBlank() || text.codePointCount(0, text.length()) > ViettelTtsClient.MAX_TEXT_CODEPOINTS)
            throw new ApiException(ErrorCode.NARRATION_UNAVAILABLE, "Quiz narration unavailable");
        return new Source(english, text.trim());
    }
}
