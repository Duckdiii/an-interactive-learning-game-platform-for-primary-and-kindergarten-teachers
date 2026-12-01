package com.aigameplatform.backend.service.validation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.dto.admin.AiConfigVersionDto;
import com.aigameplatform.backend.service.admin.AiConfigService;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import com.aigameplatform.backend.service.validation.safety.ContentModerationClient;
import com.aigameplatform.backend.service.validation.safety.ModerationResult;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ContentSafetyThresholdTest {

    private static ContentSafetyCheck checkWithThreshold(double threshold) {
        var config = mock(AiConfigService.class);
        when(config.getActiveConfig()).thenReturn(new AiConfigVersionDto(
                "v1", "p", 0.4, 2000, threshold, null, false, true, "sha", null, "admin"));
        var client = mock(ContentModerationClient.class);
        when(client.isConfigured()).thenReturn(true);
        return new ContentSafetyCheck(new BlockedWordList(List.of()), client, true, config);
    }

    @Test
    void anAdminThresholdAbovetheCapStillBlocksHighScores() {
        var result = new ModerationResult(false, List.of(), Map.of("violence", 0.96));

        assertThat(checkWithThreshold(1.0).isUnsafe(result)).isTrue();
    }

    @Test
    void scoresBelowTheCapAreNotBlockedByTheCapAlone() {
        var result = new ModerationResult(false, List.of(), Map.of("violence", 0.5));

        assertThat(checkWithThreshold(1.0).isUnsafe(result)).isFalse();
    }
}
