package com.aigameplatform.backend.service.curriculum;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashSet;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import javax.sql.DataSource;
import lombok.extern.slf4j.Slf4j;

/** Production readiness check; contains no CLI, credential parsing, or ingestion code. */
@Slf4j
public final class CurriculumDatasetReadiness {

    /** Khóa cố định dùng cho PostgreSQL session advisory lock để tránh nhiều replica cùng nạp trùng vector YCCĐ. */
    static final long INGEST_ADVISORY_LOCK_KEY = 72491830412569103L;

    public record DatasetStatus(
            String datasetVersion,
            String curriculumVersion,
            int primaryOutcomes,
            int controlOutcomes,
            int expectedChunks,
            int presentChunks,
            int unexpectedChunks,
            boolean complete) {
    }

    /** Đại diện phiên khóa phân tán PostgreSQL; gọi {@link #close()} để nhả khóa và đóng kết nối. */
    public interface IngestLock extends AutoCloseable {
        @Override
        void close();
    }

    private final DataSource dataSource;

    public CurriculumDatasetReadiness(DataSource dataSource) {
        this.dataSource = Objects.requireNonNull(dataSource);
    }

    /**
     * Cố gắng lấy PostgreSQL advisory lock không chặn ({@code pg_try_advisory_lock}).
     * Trả {@link Optional#empty()} nếu một instance khác đang giữ khóa nạp. Nếu DB không phải PostgreSQL
     * (ví dụ H2 hoặc mock test), trả khóa no-op để vẫn chạy được cục bộ.
     */
    public Optional<IngestLock> tryAcquireIngestLock() {
        Connection connection = null;
        try {
            connection = dataSource.getConnection();
            var meta = connection.getMetaData();
            String product = meta != null ? meta.getDatabaseProductName() : null;
            if (product == null || !product.toLowerCase(java.util.Locale.ROOT).contains("postgres")) {
                connection.close();
                return Optional.of(() -> {});
            }
            boolean acquired = false;
            try (PreparedStatement ps = connection.prepareStatement("SELECT pg_try_advisory_lock(?)")) {
                ps.setLong(1, INGEST_ADVISORY_LOCK_KEY);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        acquired = rs.getBoolean(1);
                    }
                }
            }
            if (!acquired) {
                connection.close();
                return Optional.empty();
            }
            Connection lockedConnection = connection;
            return Optional.of(() -> releasePostgresLock(lockedConnection));
        } catch (SQLException ex) {
            closeQuietly(connection);
            throw new IllegalStateException("Failed to acquire curriculum ingest advisory lock", ex);
        }
    }

    private static void releasePostgresLock(Connection connection) {
        try (PreparedStatement ps = connection.prepareStatement("SELECT pg_advisory_unlock(?)")) {
            ps.setLong(1, INGEST_ADVISORY_LOCK_KEY);
            ps.executeQuery().close();
        } catch (SQLException ex) {
            log.warn("Không nhả được PostgreSQL advisory lock nạp YCCĐ ({})", ex.getClass().getSimpleName());
        } finally {
            closeQuietly(connection);
        }
    }

    private static void closeQuietly(Connection connection) {
        if (connection == null) return;
        try {
            connection.close();
        } catch (SQLException ignored) {
            // Đóng kết nối sẽ tự giải phóng session advisory lock trên PostgreSQL.
        }
    }

    public Set<String> existingEmbeddingIds(CurriculumDataset dataset, String embeddingModel) {
        Objects.requireNonNull(dataset, "dataset is required");
        if (embeddingModel == null || embeddingModel.isBlank()) {
            throw new IllegalArgumentException("embeddingModel is required");
        }
        try {
            var found = new HashSet<String>();
            try (var connection = dataSource.getConnection(); var statement = connection.prepareStatement("""
                    SELECT embedding_id FROM public.curriculum_embeddings
                    WHERE metadata->>'datasetVersion' = ? AND metadata->>'sourceSha256' = ?
                      AND metadata->>'embeddingModel' = ?
                    """)) {
                statement.setString(1, dataset.source().datasetVersion());
                statement.setString(2, dataset.source().sourceSha256());
                statement.setString(3, embeddingModel);
                try (var rows = statement.executeQuery()) {
                    while (rows.next()) found.add(rows.getString(1));
                }
            }
            return Set.copyOf(found);
        } catch (SQLException exception) {
            throw new IllegalStateException("Curriculum dataset readiness check failed", exception);
        }
    }

    public DatasetStatus inspect(CurriculumDataset dataset, String embeddingModel) {
        Set<String> found = existingEmbeddingIds(dataset, embeddingModel);
        Set<String> expected = dataset.chunks().stream()
                .map(c -> c.embeddingId(dataset.source(), embeddingModel, CurriculumEmbeddingContract.DIMENSION))
                .collect(Collectors.toSet());
        int primary = (int) dataset.chunks().stream().filter(c -> !c.control()).count();
        int control = dataset.chunks().size() - primary;
        int present = (int) found.stream().filter(expected::contains).count();
        int unexpected = found.size() - present;
        return new DatasetStatus(
                dataset.source().datasetVersion(),
                dataset.source().curriculumVersion(),
                primary,
                control,
                expected.size(),
                present,
                unexpected,
                found.equals(expected));
    }

    public void requireComplete(CurriculumDataset dataset, String embeddingModel) {
        Set<String> found = existingEmbeddingIds(dataset, embeddingModel);
        Set<String> expected = dataset.chunks().stream()
                .map(c -> c.embeddingId(dataset.source(), embeddingModel, CurriculumEmbeddingContract.DIMENSION))
                .collect(Collectors.toSet());
        if (!found.equals(expected)) {
            throw new IllegalStateException("Dataset is missing or differs from the reviewed corpus; retrieval is unavailable");
        }
    }
}
