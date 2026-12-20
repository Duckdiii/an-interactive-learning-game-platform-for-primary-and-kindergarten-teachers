package com.aigameplatform.backend.service.asset.vector;

import java.util.List;

/** Cổng tìm khái niệm hình gần nghĩa nhất với một chữ; bản thật dùng embedding + pgvector, test dùng bản giả. */
public interface ConceptVectorIndex {

    /** @param similarity độ giống cosine, 0..1, càng cao càng gần nghĩa */
    record Scored(String conceptId, double similarity) {
    }

    /** @return tối đa {@code limit} khái niệm, giống nhất trước; rỗng khi không tra được (lỗi mạng, chưa dựng chỉ mục) */
    List<Scored> nearest(String text, int limit);
}
