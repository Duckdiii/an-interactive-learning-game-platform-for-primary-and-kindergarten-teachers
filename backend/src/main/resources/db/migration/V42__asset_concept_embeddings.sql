-- Vector của khái niệm hình (nhãn + đồng nghĩa) cho bước chọn hình bằng nghĩa (VectorConceptResolver). V1 bật vector ở schema extensions.
-- Dữ liệu dựng lại được từ đồ thị khái niệm, nên không có khóa ngoại; đổi mô hình embedding thì dòng cũ bị thay khi khởi động.
CREATE TABLE public.asset_concept_embeddings (
    concept_id TEXT PRIMARY KEY,
    model TEXT NOT NULL,
    source_text TEXT NOT NULL,
    embedding extensions.vector(768) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Chỉ backend đọc ghi, như curriculum_embeddings.
ALTER TABLE public.asset_concept_embeddings ENABLE ROW LEVEL SECURITY;
