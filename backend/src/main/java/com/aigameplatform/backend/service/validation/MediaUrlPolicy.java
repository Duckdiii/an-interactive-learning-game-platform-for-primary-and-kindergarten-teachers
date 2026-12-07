package com.aigameplatform.backend.service.validation;

import com.aigameplatform.backend.entity.enums.GameType;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * Nguồn được phép cho {@code imageUrl} và {@code audioUrl} trong nội dung game. Các URL này không đi qua kiểm duyệt văn bản
 * (Layer 3 bỏ qua khóa kết thúc bằng Url), và trình duyệt của trẻ sẽ tải thẳng, nên chỉ nhận nguồn hệ thống kiểm soát:
 * tệp tải lên của mình, danh mục hình có sẵn (trong repo hoặc kho hình trên Supabase Storage), ảnh Pexels từ bộ chọn ảnh. Riêng loại game có bước tải và kiểm nội dung ảnh khi
 * xuất bản (VISUAL_CLOZE, ODD_ONE_OUT) được dùng thêm https tùy ý cho ảnh.
 *
 * <p>Hình dạng địa chỉ luôn bị kiểm (không javascript:, data:, http, //host, userinfo, "..") ở mọi môi trường. Việc giới hạn host chỉ bật khi
 * {@code app.media.restrict-external-urls=true} (profile prod), vì ví dụ DSL và môi trường dev dùng host mẫu.
 */
@Component
public class MediaUrlPolicy {

    private static final Set<GameType> FREE_HTTPS_IMAGE_TYPES = Set.of(GameType.VISUAL_CLOZE, GameType.ODD_ONE_OUT);
    private static final String PEXELS_IMAGE_HOST = "images.pexels.com";
    private static final Set<String> URL_KEYS = Set.of("imageUrl", "audioUrl", "sceneImageUrl");

    private final String mediaBase;
    private final String assetStoreBase;
    private final boolean restrictExternal;

    /**
     * @param assetStoreBase URL công khai của kho hình game trên Supabase Storage (đến hết tên bucket); rỗng thì không tin kho nào.
     *                       Tin cả bucket nên bucket chỉ được ghi bằng service role (không thêm policy INSERT/UPDATE cho anon).
     */
    public MediaUrlPolicy(@Value("${media.storage.base-url:http://localhost:8080/media}") String mediaBase,
            @Value("${app.assets.storage.public-base-url:}") String assetStoreBase,
            @Value("${app.media.restrict-external-urls:false}") boolean restrictExternal) {
        this.mediaBase = mediaBase.replaceAll("/+$", "");
        this.assetStoreBase = trustedStoreBase(assetStoreBase);
        this.restrictExternal = restrictExternal;
    }

    private static final java.util.regex.Pattern STORE_BASE =
            java.util.regex.Pattern.compile("https://[a-z0-9]+\\.supabase\\.co/storage/v1/object/public/[A-Za-z0-9_-]+");

    /**
     * Chuẩn hóa URL kho hình (dùng chung với {@code GameAssetCatalog} để hai bên không lệch nhau).
     *
     * @return "" khi chưa cấu hình (không tin kho nào), hoặc URL đúng một bucket công khai, không có "/" cuối
     * @throws IllegalStateException khi có giá trị mà không phải URL của đúng một bucket: thiếu tên bucket thì mọi bucket công khai
     *                               của project đều được tin, nên dừng khởi động thay vì âm thầm bỏ qua
     */
    public static String trustedStoreBase(String raw) {
        String base = raw == null ? "" : raw.strip().replaceAll("/+$", "");
        if (base.isEmpty()) return "";
        if (!STORE_BASE.matcher(base).matches()) {
            throw new IllegalStateException("app.assets.storage.public-base-url phải có dạng "
                    + "https://<ref>.supabase.co/storage/v1/object/public/<bucket>, nhận được: " + base);
        }
        return base;
    }

    /** Chỉ kiểm hình dạng địa chỉ, không giới hạn host (dựng tay khi test, môi trường dev). */
    public static MediaUrlPolicy unrestricted(String mediaBase) {
        return new MediaUrlPolicy(mediaBase, "", false);
    }

    /** Khóa chứa địa chỉ tệp trong nội dung game (ảnh cảnh của VISUAL_CLOZE tính là ảnh). */
    public static boolean isUrlKey(String key) {
        return URL_KEYS.contains(key);
    }

    /** Lý do bị từ chối, hoặc null nếu hợp lệ. */
    public String violation(GameType type, String key, String rawUrl) {
        String url = rawUrl.trim();
        if (isInternal(url)) return null;
        URI uri = httpsUri(url);
        if (uri == null) return "địa chỉ phải là đường dẫn của hệ thống hoặc https hợp lệ";
        if (!restrictExternal) return null;
        if ("audioUrl".equals(key)) return "âm thanh chỉ được lấy từ kho tệp của hệ thống";
        if (PEXELS_IMAGE_HOST.equalsIgnoreCase(uri.getHost()) || FREE_HTTPS_IMAGE_TYPES.contains(type)) return null;
        return "ảnh chỉ được lấy từ tệp tải lên, danh mục hình có sẵn hoặc Pexels";
    }

    private boolean isInternal(String url) {
        // Không nhận dạng mã hóa (%2e%2e), khoảng trắng/ký tự điều khiển (trình duyệt bỏ tab, xuống dòng khi phân tích URL).
        if (url.contains("..") || url.contains("\\") || url.contains("%") || url.chars().anyMatch(ch -> ch <= 0x20 || ch == 0x7f)) {
            return false;
        }
        return url.startsWith("/assets/") || url.startsWith("/media/") || url.startsWith(mediaBase + "/")
                || (!assetStoreBase.isEmpty() && url.startsWith(assetStoreBase + "/"));
    }

    private static URI httpsUri(String url) {
        try {
            URI uri = new URI(url);
            boolean ok = "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null;
            return ok ? uri : null;
        } catch (URISyntaxException e) {
            return null;
        }
    }

    /**
     * Có địa chỉ mới (không có ở bản trước) nằm ngoài nguồn do hệ thống kiểm soát (tệp tải lên, danh mục hình, Pexels) hay không.
     * Game đã xuất bản mà có địa chỉ như vậy phải xuất bản lại để chạy bước tải và kiểm ảnh.
     */
    public boolean introducesUntrustedSource(Set<String> before, Set<String> after) {
        return after.stream().filter(url -> !before.contains(url)).map(String::trim).anyMatch(url -> {
            if (isInternal(url)) return false;
            URI uri = httpsUri(url);
            return uri == null || !PEXELS_IMAGE_HOST.equalsIgnoreCase(uri.getHost());
        });
    }

    /** Mọi giá trị imageUrl/audioUrl/sceneImageUrl trong cây JSON, để biết một lần sửa có đổi nguồn tệp hay không. */
    public static Set<String> urlsIn(JsonNode node) {
        Set<String> urls = new TreeSet<>();
        collect(node, urls);
        return urls;
    }

    /** Như {@link #urlsIn} nhưng chỉ ảnh (imageUrl, sceneImageUrl), không tính audioUrl. */
    public static Set<String> imageUrlsIn(JsonNode node) {
        Set<String> urls = new TreeSet<>();
        collect(node, urls, key -> !"audioUrl".equals(key));
        return urls;
    }

    private static void collect(JsonNode node, Set<String> urls) {
        collect(node, urls, key -> true);
    }

    private static void collect(JsonNode node, Set<String> urls, java.util.function.Predicate<String> keyFilter) {
        if (node.isObject()) {
            node.properties().forEach(entry -> {
                if (isUrlKey(entry.getKey()) && entry.getValue().isString()) {
                    if (keyFilter.test(entry.getKey())) urls.add(entry.getValue().asString());
                } else collect(entry.getValue(), urls, keyFilter);
            });
        } else if (node.isArray()) {
            node.forEach(child -> collect(child, urls, keyFilter));
        }
    }
}
