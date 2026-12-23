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
import java.util.TreeMap;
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
 *
 * <p>Khi đã cấu hình kho, mọi hình đưa cho AI đều có URL kho: hình repo dùng bản sao trên kho (resources/assets/game-asset-repo-store-paths.json),
 * hình repo chưa có bản sao thì không được đưa (coi như chưa tải lên, xem {@link #isDeferred}). URL {@code /assets/...} của game đã lưu
 * vẫn tra ngược được bằng {@link #findByUrl}. Chưa cấu hình kho (máy dev, test) thì dùng danh mục repo như trước.
 */
@Component
public class GameAssetCatalog {

    private static final String RESOURCE = "/assets/game-asset-catalog.json";
    /** Đường dẫn trên kho của bản sao mỗi hình repo, sinh bằng scripts/assets/build-repo-store-paths.mjs. */
    private static final String REPO_STORE_PATHS_RESOURCE = "/assets/game-asset-repo-store-paths.json";
    private static final String STORE_RESOURCE = "/assets/game-asset-store-catalog.json";
    /** Hình soft-cartoon trên cùng kho, sinh bằng scripts/assets/build-soft-cartoon-catalog.mjs (đứng sau kho cũ để nhãn gốc là hình cũ). */
    private static final String SOFT_CARTOON_RESOURCE = "/assets/game-asset-soft-cartoon-catalog.json";
    /**
     * Hình không phải minh họa cho một từ (nền, linh vật, giao diện, ô ghép, quân cờ, cờ...), sinh bằng
     * scripts/assets/build-extra-asset-catalog.mjs. Mỗi mục có "role". Chúng chỉ tra được bằng {@link #findExtra} và {@link #extrasOfRole};
     * {@link #find}, {@link #urlOf}, {@link #findByUrl}, {@link #entries()}, {@link #promptList()}, bộ chọn hình theo nhãn và đồ thị khái niệm
     * không thấy chúng: prompt liệt kê cả danh mục cho AI nên vài nghìn mục thô sẽ làm phình prompt, nhiễu việc chọn hình và làm
     * các nơi coi {@code find} là "hình có nghĩa" (luật Layer 2, bộ gán hình) chấp nhận nhầm id nền, ô ghép.
     */
    private static final String EXTRA_RESOURCE = "/assets/game-asset-extra-catalog.json";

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

    /** Hình cùng nhãn thuộc bộ vẽ {@code family}; null nếu bộ đó không có. */
    public String urlInFamily(String label, String family) {
        return assets.values().stream()
                .filter(entry -> entry.family().equals(family) && entry.label().equalsIgnoreCase(label))
                .map(Entry::url).findFirst().orElse(null);
    }

    private final Map<String, Entry> assets = new LinkedHashMap<>();
    /** URL cũ {@code /assets/...} của hình repo → id (chỉ khi có kho): để game đã lưu vẫn tra ngược được về hình đang dùng URL kho. */
    private final Map<String, String> repoUrls = new HashMap<>();
    /** Hình phụ theo id (xem {@link #EXTRA_RESOURCE}). */
    private final Map<String, Extra> extras = new LinkedHashMap<>();

    private record Extra(Entry entry, String role) {
    }
    /** Id hình chưa dùng được (kho chưa cấu hình, hoặc hình repo chưa có bản sao trên kho): đồ thị khái niệm vẫn được nhắc tới chúng. */
    private final Set<String> deferredIds = new HashSet<>();

    /**
     * @param storeBase URL công khai của bucket kho hình ({@code app.assets.storage.public-base-url}); có giá trị thì nối thêm các hình
     *                  của {@value #STORE_RESOURCE} sau danh mục trong repo (mục trong repo đứng trước nên vẫn là bản gốc của nhãn),
     *                  rỗng thì bỏ qua vì {@link MediaUrlPolicy} cũng không tin URL của kho
     */
    public GameAssetCatalog(JsonMapper jsonMapper, @Value("${app.assets.storage.public-base-url:}") String storeBase) {
        JsonNode repoAssets = read(jsonMapper, RESOURCE);
        if (repoAssets.isEmpty()) throw new IllegalStateException("Danh mục hình rỗng: " + RESOURCE);
        String base = MediaUrlPolicy.trustedStoreBase(storeBase);
        if (base.isEmpty()) loadRepoOnly(jsonMapper, repoAssets);
        else loadWithStore(jsonMapper, repoAssets, base);
    }

    /** Chưa cấu hình kho: chỉ hình repo dùng được, hình của kho chỉ ghi nhận là chưa dùng được. */
    private void loadRepoOnly(JsonMapper jsonMapper, JsonNode repoAssets) {
        for (JsonNode asset : repoAssets) put(asset, asset.path("url").asString());
        for (String resource : List.of(STORE_RESOURCE, SOFT_CARTOON_RESOURCE, EXTRA_RESOURCE)) {
            for (JsonNode asset : read(jsonMapper, resource)) deferredIds.add(asset.path("id").asString());
        }
    }

    /** Đã cấu hình kho: mọi hình đều có URL kho; hình repo chưa có bản sao trên kho thì chưa dùng được. */
    private void loadWithStore(JsonMapper jsonMapper, JsonNode repoAssets, String base) {
        Map<String, String> storePaths = repoStorePaths(jsonMapper, repoAssets);
        for (JsonNode asset : repoAssets) {
            String id = asset.path("id").asString();
            String path = storePaths.get(id);
            repoUrls.put(asset.path("url").asString(), id);
            // Ô màu chỉ là SVG nhỏ của frontend, không cần bản sao trên kho.
            if (path == null && asset.path("url").asString().startsWith("/assets/shapes/")) put(asset, asset.path("url").asString());
            else if (path == null) deferredIds.add(id);
            else put(asset, base + "/" + path);
        }
        for (String resource : List.of(STORE_RESOURCE, SOFT_CARTOON_RESOURCE)) {
            for (JsonNode asset : read(jsonMapper, resource)) {
                String id = asset.path("id").asString();
                if (assets.containsKey(id) || deferredIds.contains(id)) throw new IllegalStateException("Id hình trùng giữa các danh mục: " + id);
                put(asset, base + "/" + asset.path("path").asString());
            }
        }
        for (JsonNode asset : read(jsonMapper, EXTRA_RESOURCE)) {
            String id = asset.path("id").asString();
            if (assets.containsKey(id) || extras.containsKey(id) || deferredIds.contains(id)) throw new IllegalStateException("Id hình trùng giữa các danh mục: " + id);
            extras.put(id, new Extra(toEntry(asset, base + "/" + asset.path("path").asString()), asset.path("role").asString()));
        }
    }

    /** id hình repo → đường dẫn bản sao trên kho; id không có trong danh mục repo là lỗi dữ liệu nên dừng khi khởi động. */
    private static Map<String, String> repoStorePaths(JsonMapper jsonMapper, JsonNode repoAssets) {
        Set<String> repoIds = new HashSet<>();
        for (JsonNode asset : repoAssets) repoIds.add(asset.path("id").asString());
        Map<String, String> paths = new HashMap<>();
        for (JsonNode asset : read(jsonMapper, REPO_STORE_PATHS_RESOURCE)) {
            String id = asset.path("id").asString();
            if (!repoIds.contains(id)) throw new IllegalStateException("Đường dẫn kho cho id không có trong danh mục repo: " + id);
            paths.put(id, asset.path("path").asString());
        }
        return paths;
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
        Entry entry = toEntry(asset, url);
        assets.put(entry.id(), entry);
    }

    private static Entry toEntry(JsonNode asset, String url) {
        return new Entry(asset.path("id").asString(), asset.path("label").asString(), url, asset.path("group").asString(),
                asset.path("family").asString(), strings(asset.path("keywords")), strings(asset.path("exactKeywords")));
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

    /** @return hình phụ (nền, linh vật, giao diện, ô ghép...) của id, hoặc null; rỗng khi chưa cấu hình kho */
    public Entry findExtra(String assetId) {
        Extra extra = assetId == null ? null : extras.get(assetId.strip());
        return extra == null ? null : extra.entry();
    }

    /** @return các hình phụ của vai trò này, giữ thứ tự trong file; rỗng khi chưa cấu hình kho */
    public List<Entry> extrasOfRole(String role) {
        return extras.values().stream().filter(extra -> role.equals(extra.role())).map(Extra::entry).toList();
    }

    /** @return số hình phụ theo vai trò (tên vai trò → số hình) */
    public Map<String, Long> extraRoleCounts() {
        return extras.values().stream().collect(Collectors.groupingBy(Extra::role, TreeMap::new, Collectors.counting()));
    }

    /** @return hình có đường dẫn này, hoặc null (ví dụ hình do giáo viên tự tải lên không thuộc danh mục) */
    public Entry findByUrl(String url) {
        if (url == null) return null;
        Entry found = assets.values().stream().filter(entry -> entry.url().equals(url)).findFirst().orElse(null);
        if (found != null) return found;
        // URL cũ /assets/... của game đã lưu: trả hình cùng id đang dùng URL kho; hình chưa có trên kho thì null như hình lạ
        // (không có trong chỉ mục chọn hình nên kiểm nghĩa theo chữ sẽ báo sai cho game đúng).
        String id = repoUrls.get(url);
        return id == null ? null : assets.get(id);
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
