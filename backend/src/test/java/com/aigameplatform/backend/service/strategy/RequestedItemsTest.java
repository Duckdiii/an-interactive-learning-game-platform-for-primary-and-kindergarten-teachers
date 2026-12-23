package com.aigameplatform.backend.service.strategy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class RequestedItemsTest {
    private final MemoryCardGameStrategy strategy = new MemoryCardGameStrategy(JsonMapper.builder().build());

    @Test
    void readsTheTotalTheTeacherAskedFor() {
        assertThat(strategy.requestedItems("lật thẻ phép cộng\nsố lượng: 6 cặp")).isEqualTo(6);
    }

    @Test
    void ignoresPerScreenCountsAndTextWithoutACount() {
        assertThat(strategy.requestedItems("mỗi màn 4 cặp")).isZero();
        assertThat(strategy.requestedItems("lật thẻ con vật")).isZero();
    }
}
