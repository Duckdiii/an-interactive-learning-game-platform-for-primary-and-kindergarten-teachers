package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.service.factory.GameAssetCatalog;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Curated Noto Emoji 2D assets. IDs and URLs remain stable for saved game drafts.
 * {@link #assets()} chỉ gồm bộ Noto (danh sách cho giáo viên chọn); {@link #find} và {@link #findByUrlAndLabel} tra thêm kho hình
 * của dự án ({@link GameAssetCatalog}) để Nghe và chọn hình, Tìm vật khác loại không bị gói trong 15 hình Noto.
 */
@Component
public class NotoEmojiCatalog {
    public record Asset(String id, String label, String group, String imageUrl, String conceptId) { }

    /** Kho hình của dự án; null trong test không cần kho. */
    private final GameAssetCatalog projectAssets;

    public NotoEmojiCatalog() {
        this(null);
    }

    @Autowired
    public NotoEmojiCatalog(GameAssetCatalog projectAssets) {
        this.projectAssets = projectAssets;
    }

    private static Asset asset(String id, String label, String group, String file) {
        return new Asset(id, label, group, "/assets/noto/" + file + ".svg", group.equals("cat") ? "cat" : id);
    }

    /** Hình học cơ bản do dự án tự vẽ: cùng hình khác màu là cùng nhóm, để bài "tìm hình khác loại" có đủ hình. */
    private static Asset shape(String shape, String color, String label) {
        String id = shape + "-" + color;
        return new Asset(id, label, shape, "/assets/shapes/" + id + ".svg", id);
    }

    private static final List<Asset> ASSETS = List.of(
            asset("cat-face", "Mèo", "cat", "emoji_u1f431"),
            asset("cat-smiling", "Mèo cười", "cat", "emoji_u1f63a"),
            asset("cat-standing", "Mèo đứng", "cat", "emoji_u1f408"),
            asset("dog-face", "Chó", "dog", "emoji_u1f436"),
            asset("apple", "Táo", "fruit", "emoji_u1f34e"),
            asset("banana", "Chuối", "fruit", "emoji_u1f34c"),
            asset("grapes", "Nho", "fruit", "emoji_u1f347"),
            asset("strawberry", "Dâu tây", "fruit", "emoji_u1f353"),
            asset("carrot", "Cà rốt", "vegetable", "emoji_u1f955"),
            asset("car", "Ô tô", "road-transport", "emoji_u1f697"),
            asset("bus", "Xe buýt", "road-transport", "emoji_u1f68c"),
            asset("taxi", "Taxi", "road-transport", "emoji_u1f695"),
            asset("truck", "Xe tải", "road-transport", "emoji_u1f69a"),
            asset("bicycle", "Xe đạp", "road-transport", "emoji_u1f6b2"),
            asset("ship", "Tàu thủy", "water-transport", "emoji_u1f6a2"),
            shape("circle", "red", "Hình tròn đỏ"),
            shape("circle", "blue", "Hình tròn xanh"),
            shape("circle", "yellow", "Hình tròn vàng"),
            shape("square", "red", "Hình vuông đỏ"),
            shape("square", "blue", "Hình vuông xanh"),
            shape("square", "yellow", "Hình vuông vàng"),
            shape("triangle", "red", "Hình tam giác đỏ"),
            shape("triangle", "blue", "Hình tam giác xanh"),
            shape("triangle", "yellow", "Hình tam giác vàng"));

    public List<Asset> assets() { return ASSETS; }

    public Optional<Asset> find(String id) {
        Optional<Asset> noto = ASSETS.stream().filter(asset -> asset.id().equals(id)).findFirst();
        if (noto.isPresent() || projectAssets == null) return noto;
        return Optional.ofNullable(projectAssets.find(id)).map(NotoEmojiCatalog::fromProject);
    }

    /** Hình có đúng đường dẫn và nhãn này, trong bộ Noto hoặc kho hình của dự án. */
    public Optional<Asset> findByUrlAndLabel(String url, String label) {
        Optional<Asset> noto = ASSETS.stream()
                .filter(asset -> asset.imageUrl().equals(url) && asset.label().equals(label)).findFirst();
        if (noto.isPresent() || projectAssets == null) return noto;
        return Optional.ofNullable(projectAssets.findByUrl(url)).filter(entry -> entry.label().equals(label))
                .map(NotoEmojiCatalog::fromProject);
    }

    /** Khái niệm của hình kho là nhãn đã chuẩn hóa: cùng vật ở nhiều phong cách vẫn là một khái niệm, nên không trùng trong một câu. */
    private static Asset fromProject(GameAssetCatalog.Entry entry) {
        return new Asset(entry.id(), entry.label(), entry.group(), entry.url(), "label:" + entry.label().toLowerCase(Locale.ROOT));
    }
}
