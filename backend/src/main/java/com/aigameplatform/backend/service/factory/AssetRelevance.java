package com.aigameplatform.backend.service.factory;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Cổng chung "hình phải được chữ nhắc tới": một hình chỉ được giữ khi tên hoặc từ khóa của nó xuất hiện trong chữ của câu
 * (đề, mô tả hình, lời đọc, đáp án). Câu toán trừu tượng nên không còn hình búa, bảng phấn do AI hay bộ gán chọn nhầm, mà
 * không cần thêm một luật cho mỗi ca. Thiếu chữ khớp thì bỏ hình (game vẫn chơi được, chỉ không có hình thừa).
 */
final class AssetRelevance {

    /** Từ loại đứng trước danh từ, không đủ để nói hình có liên quan ("con", "cái"...). */
    private static final Set<String> CLASSIFIERS = Set.of("con", "cai", "qua", "chiec", "hinh", "buc", "cay", "bo", "mot", "nhung", "cac");

    private AssetRelevance() {
    }

    static boolean mentions(GameAssetCatalog.Entry entry, List<String> context) {
        String text = " " + plain(String.join(" ", context.stream().filter(c -> c != null).toList())) + " ";
        return Stream.concat(Stream.concat(Stream.of(entry.label()), entry.exactKeywords().stream()), entry.keywords().stream())
                .filter(phrase -> phrase != null && !phrase.isBlank())
                .map(AssetRelevance::plain)
                .anyMatch(phrase -> phrase.length() >= 2 && (text.contains(" " + phrase + " ") || anyDistinctiveWord(phrase, text)));
    }

    private static boolean anyDistinctiveWord(String phrase, String text) {
        return Stream.of(phrase.split(" ")).filter(w -> w.length() >= 2 && !CLASSIFIERS.contains(w))
                .anyMatch(w -> text.contains(" " + w + " "));
    }

    /** Chữ thường, bỏ dấu, chỉ giữ chữ và số, một khoảng trắng giữa các từ ("Cái búa" thành "cai bua"). */
    static String plain(String value) {
        String noMarks = Normalizer.normalize(value.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replace('đ', 'd');
        return noMarks.replaceAll("[^a-z0-9]+", " ").strip();
    }
}
