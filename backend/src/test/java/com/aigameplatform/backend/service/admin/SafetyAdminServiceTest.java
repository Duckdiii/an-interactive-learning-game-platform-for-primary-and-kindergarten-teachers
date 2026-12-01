package com.aigameplatform.backend.service.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.aigameplatform.backend.dto.admin.BlockedWordsDto;
import com.aigameplatform.backend.repository.BlockedWordEntityRepository;
import com.aigameplatform.backend.service.validation.safety.BlockedWordList;
import java.util.List;
import org.junit.jupiter.api.Test;

class SafetyAdminServiceTest {

    @Test
    void replacingTheListCanAddWordsButNeverDropTheBaseline() {
        var list = new BlockedWordList(List.of("cứt", "đồ ngu"));
        var service = new SafetyAdminService(mock(BlockedWordEntityRepository.class), list, mock(AuditLogService.class));

        BlockedWordsDto result = service.replaceBlockedWords(new BlockedWordsDto(List.of("từmới")), null, "127.0.0.1");

        assertThat(result.words()).contains("từmới", "cứt", "đồ ngu");
        assertThat(list.findIn("hôm nay cứt quá")).isPresent();
        assertThat(list.findIn("từmới")).isPresent();
    }

    @Test
    void startupReloadRestoresBaselineWordsMissingFromTheDatabase() {
        var list = new BlockedWordList(List.of("cứt", "đồ ngu"));
        var repo = mock(BlockedWordEntityRepository.class);
        org.mockito.Mockito.when(repo.findAllByOrderByWordAsc()).thenReturn(List.of(
                com.aigameplatform.backend.entity.BlockedWordEntity.builder().id("1").word("riêng").build()));

        new SafetyAdminService(repo, list, mock(AuditLogService.class)).init();

        assertThat(list.getWords()).contains("riêng", "cứt", "đồ ngu");
    }

    @Test
    void anEmptyReplacementKeepsTheBaseline() {
        var list = new BlockedWordList(List.of("cứt"));
        var service = new SafetyAdminService(mock(BlockedWordEntityRepository.class), list, mock(AuditLogService.class));

        assertThat(service.replaceBlockedWords(new BlockedWordsDto(List.of()), null, "127.0.0.1").words())
                .containsExactly("cứt");
    }
}
