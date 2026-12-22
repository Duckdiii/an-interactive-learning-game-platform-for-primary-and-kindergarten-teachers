package com.aigameplatform.backend.service.play;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import com.aigameplatform.backend.service.narration.ElevenLabsTtsClient;
import com.aigameplatform.backend.service.narration.SynthesizedAudio;
import com.aigameplatform.backend.service.narration.ViettelTtsClient;
import org.junit.jupiter.api.Test;

class QuizSpeechTest {
    @Test
    void readsTheCompleteVietnameseQuizPromptAndEveryOption() {
        var quiz = new com.aigameplatform.backend.entity.question.QuizQuestion();
        quiz.setAudioText("Có mấy quả táo?");
        quiz.setText("Có mấy quả táo trong hình?");
        quiz.setOptions(java.util.List.of("2", "3", "4"));
        assertThat(QuizSpeech.source(quiz, false, "prompt"))
                .isEqualTo(new QuizSpeech.Source(false, "Có mấy quả táo trong hình?"));
        assertThat(QuizSpeech.source(quiz, false, "options"))
                .isEqualTo(new QuizSpeech.Source(false, "Đáp án 1: 2. Đáp án 2: 3. Đáp án 3: 4."));
    }

    @Test
    void routesByLanguageAndCachesReplays() {
        var vi = mock(ViettelTtsClient.class);
        var en = mock(ElevenLabsTtsClient.class);
        var limiter = mock(PlayStartRateLimiter.class);
        when(vi.synthesizeVietnamese("2")).thenReturn(new SynthesizedAudio(new byte[]{1}, 1));
        when(en.synthesizeEnglish("2")).thenReturn(new SynthesizedAudio(new byte[]{2}, 1));
        var speech = new QuizSpeech(vi, en, limiter);
        assertThat(speech.audio(new QuizSpeech.Source(false, "2"))).containsExactly(1);
        assertThat(speech.audio(new QuizSpeech.Source(true, "2"))).containsExactly(2);
        assertThat(speech.audio(new QuizSpeech.Source(false, "2"))).containsExactly(1);
        verify(vi).synthesizeVietnamese("2");
        verify(en).synthesizeEnglish("2");
        verify(limiter, times(2)).acquire("quiz-tts");
    }

    @Test
    void vietnamesePromptOfAnEnglishQuizUsesTheVietnameseVoice() {
        var quiz = new com.aigameplatform.backend.entity.question.QuizQuestion();
        quiz.setText("Đây là bộ phận nào?");
        quiz.setOptions(java.util.List.of("hand", "ear"));

        assertThat(QuizSpeech.source(quiz, true, "prompt").english()).isFalse();
        assertThat(QuizSpeech.source(quiz, true, "options").english()).isTrue();
    }
}
