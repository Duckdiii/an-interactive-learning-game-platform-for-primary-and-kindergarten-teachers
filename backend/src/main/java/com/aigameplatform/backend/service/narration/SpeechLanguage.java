package com.aigameplatform.backend.service.narration;

import com.aigameplatform.backend.entity.enums.Subject;
import java.text.Normalizer;
import java.util.Arrays;
import java.util.regex.Pattern;

/**
 * Game môn Tiếng Anh vẫn có lời dặn, câu hỏi bằng tiếng Việt; đưa các câu đó cho giọng tiếng Anh thì nghe không ra chữ nào.
 * Vì vậy chọn giọng theo chính câu cần đọc: từ 1/4 số từ trở lên có dấu tiếng Việt thì đọc giọng Việt. Phần trong dấu nháy
 * không tính, và phải có ít nhất một chữ mà tiếng Anh không dùng (để "café" vẫn là tiếng Anh).
 * shortcut: tiếng Việt không dấu ("con voi") vẫn đọc giọng Anh; cần thì lưu ngôn ngữ theo từng câu trong DSL.
 */
public final class SpeechLanguage {
    private static final Pattern VIETNAMESE_LETTER = Pattern.compile(
            "[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private static final Pattern NOT_IN_ENGLISH = Pattern.compile(
            "[ăâđêôơưảãạằẳẵắặầẩẫấậẻẽẹềểễếệỉĩịỏõọồổỗốộờởỡớợủũụừửữứựỷỹỵ]", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern QUOTED = Pattern.compile("(?<!\\p{L})['‘\"“][^'’\"”]*['’\"”](?!\\p{L})");

    private SpeechLanguage() { }

    public static boolean isEnglish(Subject subject, String text) {
        return subject == Subject.ENGLISH && !isVietnamese(text);
    }

    public static boolean isVietnamese(String text) {
        String normalized = Normalizer.normalize(text, Normalizer.Form.NFC);
        String unquoted = QUOTED.matcher(normalized).replaceAll(" ");
        String sentence = unquoted.isBlank() ? normalized : unquoted;
        var words = Arrays.stream(sentence.split("[^\\p{L}]+")).filter(word -> !word.isEmpty()).toList();
        long marked = words.stream().filter(word -> VIETNAMESE_LETTER.matcher(word).find()).count();
        return NOT_IN_ENGLISH.matcher(sentence).find() && marked * 4 >= words.size();
    }
}
