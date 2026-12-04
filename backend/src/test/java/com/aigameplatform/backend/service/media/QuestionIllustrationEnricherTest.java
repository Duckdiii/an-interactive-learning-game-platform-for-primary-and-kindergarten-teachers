package com.aigameplatform.backend.service.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.media.PexelsImageDto;
import com.aigameplatform.backend.entity.question.QuizQuestion;
import com.aigameplatform.backend.service.validation.ContentSafetyCheck;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import com.aigameplatform.backend.service.validation.safety.OpenAiModerationClient;
import com.aigameplatform.backend.service.validation.safety.ModerationResult;
import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class QuestionIllustrationEnricherTest {
    @Test
    void skipsImageAtModerationThresholdAndAttachesOnlySafeResult() {
        var pexels = mock(PexelsClient.class);
        var loader = mock(SceneImageLoader.class);
        var moderation = mock(OpenAiModerationClient.class);
        String flagged = "https://images.pexels.com/unsafe.jpg";
        String safe = "https://images.pexels.com/safe.jpg";
        byte[] flaggedBytes = {1};
        byte[] safeBytes = {2};
        when(pexels.searchOnline("apple", 2)).thenReturn(List.of(
                new PexelsImageDto(1, flagged, flagged), new PexelsImageDto(2, safe, safe)));
        when(loader.load(URI.create(flagged))).thenReturn(new LoadedSceneImage(flaggedBytes, "image/jpeg", 1, 1));
        when(loader.load(URI.create(safe))).thenReturn(new LoadedSceneImage(safeBytes, "image/jpeg", 1, 1));
        when(moderation.moderateImage(flaggedBytes, "image/jpeg")).thenReturn(new ModerationResult(false, List.of(), Map.of("violence", 0.85)));
        when(moderation.moderateImage(safeBytes, "image/jpeg")).thenReturn(new ModerationResult(false, List.of()));
        var question = new QuizQuestion();
        question.setVisualPrompt("apple");

        var safety = new ContentSafetyCheck(new BlockedWordList(List.of()), moderation, false);
        new QuestionIllustrationEnricher(pexels, loader, moderation, safety).enrich(List.of(question));

        assertThat(question.getImageUrl()).isEqualTo(safe);
    }

    private static QuestionIllustrationEnricher enricher(PexelsClient pexels) {
        var moderation = mock(OpenAiModerationClient.class);
        return new QuestionIllustrationEnricher(pexels, mock(SceneImageLoader.class), moderation,
                new ContentSafetyCheck(new BlockedWordList(List.of()), moderation, false));
    }

    @Test
    void countingQuestionsGetNoStockPhotoBecauseItsObjectCountCouldContradictTheAnswer() {
        var pexels = mock(PexelsClient.class);
        var question = new QuizQuestion();
        question.setVisualPrompt(" 3 con vịt");
        var middle = new QuizQuestion();
        middle.setVisualPrompt("đàn vịt có 3 con");

        enricher(pexels).enrich(List.of(question, middle));

        verify(pexels, never()).searchOnline(anyString(), anyInt());
        assertThat(question.getImageUrl()).isNull();
    }

    @Test
    void anExhaustedBudgetStopsSearchingSoGenerationIsNotHeldUp() {
        var pexels = mock(PexelsClient.class);
        var question = new QuizQuestion();
        question.setVisualPrompt("apple");

        enricher(pexels).enrich(List.of(question), Duration.ZERO);

        verify(pexels, never()).searchOnline(anyString(), anyInt());
    }

    @Test
    void aBudgetThatRunsOutWhileAnImageDownloadsSkipsModerationAndTheRemainingQuestions() {
        var clock = new AtomicLong();
        var pexels = mock(PexelsClient.class);
        var loader = mock(SceneImageLoader.class);
        var moderation = mock(OpenAiModerationClient.class);
        String url = "https://images.pexels.com/apple.jpg";
        when(pexels.searchOnline("apple", 2)).thenReturn(List.of(new PexelsImageDto(1, url, url)));
        when(loader.load(URI.create(url))).thenAnswer(call -> {
            clock.addAndGet(Duration.ofSeconds(11).toNanos()); // tải ảnh chậm làm hết ngân sách 10 giây
            return new LoadedSceneImage(new byte[] {1}, "image/jpeg", 1, 1);
        });
        var first = new QuizQuestion();
        first.setVisualPrompt("apple");
        var second = new QuizQuestion();
        second.setVisualPrompt("banana");

        new QuestionIllustrationEnricher(pexels, loader, moderation,
                new ContentSafetyCheck(new BlockedWordList(List.of()), moderation, false), clock::get)
                .enrich(List.of(first, second), Duration.ofSeconds(10));

        verify(moderation, never()).moderateImage(any(), any());
        verify(pexels, never()).searchOnline("banana", 2);
        assertThat(first.getImageUrl()).isNull();
    }
}
