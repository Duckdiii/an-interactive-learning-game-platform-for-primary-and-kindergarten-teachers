package com.aigameplatform.backend.dto.dsl;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record MemoryPairDsl(
        String pairId,
        PairSideDsl content,
        PairSideDsl match) {

    public MemoryPairDsl(String pairId, PairSideDsl content) {
        this(pairId, content, null);
    }
}
