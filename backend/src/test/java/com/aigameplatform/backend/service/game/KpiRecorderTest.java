package com.aigameplatform.backend.service.game;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.entity.KpiEvent;
import com.aigameplatform.backend.entity.enums.KpiEventType;
import com.aigameplatform.backend.repository.KpiEventRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

class KpiRecorderTest {

    private final KpiEventRepository events = mock(KpiEventRepository.class);
    private final KpiRecorder recorder = new KpiRecorder(events);

    @Test
    void countsContentLeavesWithoutManagementFieldsAndIds() {
        recorder.generated("t", JsonMapper.shared().readTree("""
                {"gameId":"g","status":"DRAFT","updatedAt":"now","schemaVersion":"1.0.0","gameType":"QUIZ","title":"a",
                 "questions":[{"id":"q1","text":"b","options":["c","d"]}]}"""), 1200);

        ArgumentCaptor<KpiEvent> saved = ArgumentCaptor.forClass(KpiEvent.class);
        verify(events).save(saved.capture());
        assertThat(saved.getValue().getFieldCount()).isEqualTo(4);
        assertThat(saved.getValue().getGameId()).isEqualTo("g");
        assertThat(saved.getValue().isSuccess()).isTrue();
    }

    @Test
    void failedGenerationIsRecordedAsUnsuccessful() {
        recorder.generated("t", null, 30_000);

        ArgumentCaptor<KpiEvent> saved = ArgumentCaptor.forClass(KpiEvent.class);
        verify(events).save(saved.capture());
        assertThat(saved.getValue().isSuccess()).isFalse();
        assertThat(saved.getValue().getDurationMs()).isEqualTo(30_000);
    }

    @Test
    void storageFailureNeverBreaksTheRequest() {
        when(events.save(any())).thenThrow(new IllegalStateException("db down"));

        assertThatCode(() -> recorder.record(KpiEventType.PUBLISH, "t", "g")).doesNotThrowAnyException();
    }
}
