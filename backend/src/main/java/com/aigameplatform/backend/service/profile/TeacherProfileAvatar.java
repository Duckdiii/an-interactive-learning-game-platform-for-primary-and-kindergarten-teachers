package com.aigameplatform.backend.service.profile;

import com.aigameplatform.backend.dto.profile.TeacherProfileInput;
import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;

final class TeacherProfileAvatar {
    private static final String PREFIX = "data:image/jpeg;base64,";
    private static final int MAX_SIDE = 256;

    private TeacherProfileAvatar() {
    }

    static String normalize(String value) {
        if (value.isEmpty()) return null;
        if (!value.startsWith(PREFIX) || value.length() > TeacherProfileInput.MAX_AVATAR_LENGTH) throw invalid();

        try {
            byte[] jpeg = Base64.getDecoder().decode(value.substring(PREFIX.length()));
            try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(jpeg))) {
                var readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) throw invalid();
                var reader = readers.next();
                try {
                    if (!reader.getFormatName().equalsIgnoreCase("JPEG")) throw invalid();
                    reader.setInput(input, true, true);
                    if (reader.getWidth(0) > MAX_SIDE || reader.getHeight(0) > MAX_SIDE) throw invalid();

                    // Decode and encode only pixels so custom metadata and trailing bytes are not stored.
                    var output = new ByteArrayOutputStream();
                    if (!ImageIO.write(reader.read(0), "JPEG", output)) throw invalid();
                    String encoded = PREFIX + Base64.getEncoder().encodeToString(output.toByteArray());
                    if (encoded.length() > TeacherProfileInput.MAX_AVATAR_LENGTH) throw invalid();
                    return encoded;
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException | IllegalArgumentException ex) {
            throw invalid();
        }
    }

    private static ApiException invalid() {
        return ApiException.forField(ErrorCode.VALIDATION_ERROR, "avatar",
                "Ảnh đại diện phải là ảnh JPEG hợp lệ, tối đa 256 × 256 pixel.");
    }
}
