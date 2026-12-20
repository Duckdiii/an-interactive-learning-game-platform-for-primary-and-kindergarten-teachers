package com.aigameplatform.backend.service.asset;

import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Manifest mọi tài nguyên soft-cartoon (resources/assets/asset-manifest.json, sinh bằng scripts/assets/build-asset-manifest.mjs):
 * mỗi tệp trên kho có đúng một vai trò. Vai trò {@code object} đi vào bộ chọn hình ({@link GameAssetCatalog}); các vai trò còn lại
 * (bộ bài học, nền, linh vật, giao diện, phần thưởng) đọc ở đây để tính năng tương ứng và trang chỉnh giao diện dùng chung một nguồn.
 */
@Component
public class AssetManifest {

    private static final String RESOURCE = "/assets/asset-manifest.json";

    /** Một tệp: {@code path} tính từ gốc bucket; {@code thumb} (có thể null) là bản nhỏ; {@code sets} là mã các bộ bài học chứa nó. */
    public record Item(String id, String role, String pack, String group, String label, String path, String thumb, List<String> sets) {
    }

    /** Một bộ bài học: {@code mode} (matching, ordering, related, classification) và id các hình theo thứ tự của bộ. */
    public record LearningSet(String batch, String mode, List<String> ids) {
    }

    private final List<Item> items = new ArrayList<>();
    private final List<LearningSet> learningSets = new ArrayList<>();

    public AssetManifest(JsonMapper jsonMapper) {
        try (InputStream in = AssetManifest.class.getResourceAsStream(RESOURCE)) {
            if (in == null) throw new IllegalStateException("Thiếu manifest tài nguyên: " + RESOURCE);
            JsonNode root = jsonMapper.readTree(in);
            for (JsonNode node : root.path("assets")) {
                items.add(new Item(node.path("id").asString(), node.path("role").asString(), node.path("pack").asString(),
                        node.path("group").asString(), node.path("label").asString(), node.path("path").asString(),
                        node.path("thumb").isMissingNode() ? null : node.path("thumb").asString(), strings(node.path("sets"))));
            }
            for (JsonNode node : root.path("learningSets")) {
                learningSets.add(new LearningSet(node.path("batch").asString(), node.path("mode").asString(), strings(node.path("ids"))));
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Không đọc được manifest tài nguyên: " + RESOURCE, e);
        }
    }

    private static List<String> strings(JsonNode array) {
        List<String> values = new ArrayList<>();
        for (JsonNode value : array) values.add(value.asString());
        return List.copyOf(values);
    }

    public List<Item> items() {
        return List.copyOf(items);
    }

    /** Mọi tệp của một vai trò: object, learning-set, scene, mascot, ui, reward. */
    public List<Item> byRole(String role) {
        return items.stream().filter(item -> item.role().equals(role)).toList();
    }

    public List<LearningSet> learningSets() {
        return List.copyOf(learningSets);
    }

    /** Tệp theo id, hoặc null. */
    public Item find(String id) {
        return items.stream().filter(item -> item.id().equals(id)).findFirst().orElse(null);
    }
}
