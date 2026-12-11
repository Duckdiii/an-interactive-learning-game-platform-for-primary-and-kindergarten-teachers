package com.aigameplatform.backend.service.pedagogy;

/**
 * Phân loại mô tả giáo viên theo Mục 5.3 (Dinh_huong_de_tai.md) và SRS B.8.1:
 * A = khớp cơ chế DSL có sẵn (Mức 1),
 * B = khớp cơ chế DSL + tùy biến bối cảnh/chủ đề (Mức 2),
 * C = ghép khối cơ chế động CPF / CUSTOM (Mức 3),
 * D = ngoài mọi cơ chế hiện có -> trả phương án thay thế gần nhất an toàn.
 */
public enum RequestGroup {
    A,
    B,
    C,
    D
}
