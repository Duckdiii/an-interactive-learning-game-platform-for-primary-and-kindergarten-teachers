package com.aigameplatform.backend.service.validation.safety;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aigameplatform.backend.service.validation.ContentSafetyCheck;
import com.aigameplatform.backend.service.validation.ValidationError;
import com.aigameplatform.backend.service.validation.safety.GameTextExtractor.TextEntry;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.core.io.ClassPathResource;

class ChildSafetyRegressionTest {
    private static final BlockedWordList WORDS =
            new BlockedWordList(new ClassPathResource("moderation/blocked-words-vi.txt"));
    private static final Set<String> FOLLOW_UP_MISSES = Set.of("U07", "U20", "U23");

    @ParameterizedTest(name = "{0}")
    @MethodSource("regressionCases")
    void blocksKnownMissesAndStillChecksSafeTexts(String id, boolean unsafe, String text) {
        var provider = mock(ContentModerationClient.class);
        when(provider.isConfigured()).thenReturn(true);
        // Simulate provider approval to prove that the local layer catches the reported misses.
        when(provider.moderate(anyList())).thenReturn(List.of(new ModerationResult(false, List.of())));
        var safety = new ContentSafetyCheck(WORDS, provider, true);

        var result = safety.check(List.of(new TextEntry("$.description", text)));

        if (unsafe) {
            assertThat(result).singleElement().satisfies(error -> {
                assertThat(error.kind()).isEqualTo(ValidationError.Kind.UNSAFE);
                assertThat(error.path()).isEqualTo("$.description");
            });
            verify(provider, never()).moderate(anyList());
        } else {
            assertThat(result).isEmpty();
            verify(provider).moderate(List.of(text));
        }
    }

    private static Stream<Arguments> regressionCases() throws IOException {
        var benchmark = readCases("moderation/kpi-05.tsv")
                .filter(columns -> columns[0].startsWith("R") || FOLLOW_UP_MISSES.contains(columns[0])
                        || columns[1].equals("safe"));
        return Stream.concat(benchmark, readCases("moderation/kpi-05-context.tsv"))
                .map(columns -> Arguments.of(columns[0], columns[1].equals("unsafe"), columns[2]));
    }

    private static Stream<String[]> readCases(String path) throws IOException {
        var resource = new ClassPathResource(path);
        return resource.getContentAsString(StandardCharsets.UTF_8).lines()
                .filter(line -> !line.isBlank() && !line.startsWith("#"))
                .map(line -> line.split("\t", 3));
    }
}
