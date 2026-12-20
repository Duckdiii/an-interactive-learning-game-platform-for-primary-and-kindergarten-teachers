package com.aigameplatform.backend.service.factory;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import com.aigameplatform.backend.service.validation.MediaUrlPolicy;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Danh mục hình cho game DSL (resources/assets/game-asset-catalog.json, sinh từ ASSET_CATALOG của frontend bằng
 * scripts/assets/build-game-asset-catalog.mjs), cộng hình trên kho Supabase Storage (resources/assets/game-asset-store-catalog.json,
 * sinh bằng scripts/assets/build-store-asset-catalog.mjs) khi đã cấu hình kho. Prompt liệt kê id cho AI chọn vào trường {@code asset}; factory đổi id thành
 * {@code imageUrl}. Id lạ thì không gán hình (frontend tự hiện thẻ chữ hoặc đoán như cũ).
 */
@Component
public class GameAssetCatalog {

    private static final String RESOURCE = "/assets/game-asset-catalog.json";
    private static final String STORE_RESOURCE = "/assets/game-asset-store-catalog.json";
    /** Hình soft-cartoon trên cùng kho, sinh bằng scripts/assets/build-soft-cartoon-catalog.mjs (đứng sau kho cũ để nhãn gốc là hình cũ). */
    private static final String SOFT_CARTOON_RESOURCE = "/assets/game-asset-soft-cartoon-catalog.json";

    /**
     * Một hình trong danh mục.
     *
     * @param group nhóm nghĩa (animal, food, body...); rỗng nếu JSON cũ chưa có
     * @param family họ phong cách (openmoji, fluent, kenney, custom); rỗng nếu JSON cũ chưa có
     * @param keywords từ khóa không dấu để khớp chữ với hình
     * @param exactKeywords từ khóa có dấu, khớp nguyên từ và phân biệt dấu ("bàn" khác "bạn"), cho từ ngắn trùng âm khi bỏ dấu
     */
    public record Entry(String id, String label, String url, String group, String family, List<String> keywords,
                        List<String> exactKeywords) {
    }

    private final Map<String, Entry> assets = new LinkedHashMap<>();
    /** Id hình của kho khi chưa cấu hình kho: không dùng được (không có URL tin cậy) nhưng đồ thị khái niệm vẫn được nhắc tới chúng. */
    private final Set<String> deferredIds = new HashSet<>();

    /**
     * @param storeBase URL công khai của bucket kho hình ({@code app.assets.storage.public-base-url}); có giá trị thì nối thêm các hình
     *                  của {@value #STORE_RESOURCE} sau danh mục trong repo (mục trong repo đứng trước nên vẫn là bản gốc của nhãn),
     *                  rỗng thì bỏ qua vì {@link MediaUrlPolicy} cũng không tin URL của kho
     */
    public GameAssetCatalog(JsonMapper jsonMapper, @Value("${app.assets.storage.public-base-url:}") String storeBase) {
        for (JsonNode asset : read(jsonMapper, RESOURCE)) put(asset, asset.path("url").asString());
        if (assets.isEmpty()) throw new IllegalStateException("Danh mục hình rỗng: " + RESOURCE);
        String base = MediaUrlPolicy.trustedStoreBase(storeBase);
        if (base.isEmpty()) {
            for (String resource : List.of(STORE_RESOURCE, SOFT_CARTOON_RESOURCE)) {
                for (JsonNode asset : read(jsonMapper, resource)) deferredIds.add(asset.path("id").asString());
            }
            return;
        }
        for (String resource : List.of(STORE_RESOURCE, SOFT_CARTOON_RESOURCE)) {
            for (JsonNode asset : read(jsonMapper, resource)) {
                String id = asset.path("id").asString();
                if (assets.containsKey(id)) throw new IllegalStateException("Id hình trùng giữa các danh mục: " + id);
                put(asset, base + "/" + asset.path("path").asString());
            }
        }
    }

    private static JsonNode read(JsonMapper jsonMapper, String resource) {
        try (InputStream in = GameAssetCatalog.class.getResourceAsStream(resource)) {
            if (in == null) throw new IllegalStateException("Thiếu danh mục hình: " + resource);
            return jsonMapper.readTree(in).path("assets");
        } catch (IOException e) {
            throw new UncheckedIOException("Không đọc được danh mục hình: " + resource, e);
        }
    }

    private void put(JsonNode asset, String url) {
        String id = asset.path("id").asString();
        assets.put(id, new Entry(id, asset.path("label").asString(), url, asset.path("group").asString(),
                asset.path("family").asString(), strings(asset.path("keywords")), strings(asset.path("exactKeywords"))));
    }

    private static List<String> strings(JsonNode array) {
        List<String> values = new ArrayList<>();
        for (JsonNode value : array) values.add(value.asString());
        return List.copyOf(values);
    }

    /** @return true khi id là hình của kho nhưng kho chưa được cấu hình, nên chưa có trong danh mục. */
    public boolean isDeferred(String assetId) {
        return assetId != null && deferredIds.contains(assetId.strip());
    }

    /** @return đường dẫn hình của id, hoặc null khi id trống/không có trong danh mục */
    public String urlOf(String assetId) {
        Entry entry = find(assetId);
        return entry == null ? null : entry.url();
    }

    /** @return hình của id (bỏ khoảng trắng hai đầu), hoặc null khi id trống/không có trong danh mục */
    public Entry find(String assetId) {
        return assetId == null ? null : assets.get(assetId.strip());
    }

    /** @return hình có đường dẫn này, hoặc null (ví dụ hình do giáo viên tự tải lên không thuộc danh mục) */
    public Entry findByUrl(String url) {
        if (url == null) return null;
        return assets.values().stream().filter(entry -> entry.url().equals(url)).findFirst().orElse(null);
    }

    /** Mọi hình, giữ thứ tự trong file. */
    public List<Entry> entries() {
        return List.copyOf(assets.values());
    }

    /** id → đường dẫn, giữ thứ tự trong file. */
    public Map<String, String> urls() {
        return assets.entrySet().stream().collect(Collectors.toMap(Map.Entry::getKey, entry -> entry.getValue().url(),
                (first, second) -> first, LinkedHashMap::new));
    }

    /**
     * Một dòng "id: nhãn" cho mỗi nhãn, để đưa vào prompt. Biến thể cùng nhãn (cùng khái niệm, khác họ phong cách) chỉ đưa mục
     * đứng trước trong file: AI không tự chọn họ phong cách, việc đó để cho bước gán hình sau.
     */
    public String promptList() {
        return promptLines(assets.keySet(), Integer.MAX_VALUE);
    }

    /**
     * Như {@link #promptList()} nhưng chỉ cho các id đã cho, theo thứ tự đó: mỗi nhãn một dòng, tối đa {@code limit} dòng
     * (tính sau khi bỏ trùng), và luôn ghi id mà {@link #promptList()} ghi cho nhãn đó; id lạ bị bỏ qua.
     */
    public String promptLines(java.util.Collection<String> ids, int limit) {
        Map<String, String> firstIdOfLabel = new HashMap<>();
        assets.forEach((id, entry) -> firstIdOfLabel.putIfAbsent(entry.label(), id));
        Set<String> seenLabels = new HashSet<>();
        return ids.stream().map(assets::get).filter(java.util.Objects::nonNull).map(Entry::label)
                .filter(seenLabels::add).limit(limit)
                .map(label -> firstIdOfLabel.get(label) + ": " + label)
                .collect(Collectors.joining("\n"));
    }
}
