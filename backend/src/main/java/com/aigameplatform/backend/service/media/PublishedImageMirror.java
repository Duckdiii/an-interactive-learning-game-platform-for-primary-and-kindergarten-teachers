package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.exception.ApiException;
import com.aigameplatform.backend.exception.ErrorCode;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Component;

/**
 * Chép ảnh nguồn ngoài đã qua kiểm duyệt vào kho của hệ thống. Game xuất bản trỏ tới bản chép này, nên host ngoài đổi nội dung
 * file sau đó cũng không đổi được ảnh trẻ nhìn thấy. Ảnh luôn được mã hóa lại; kho chỉ phục vụ PNG và JPG nên GIF/BMP thành PNG.
 */
@Component
public class PublishedImageMirror {
    private final MediaStorageService storage;

    public PublishedImageMirror(MediaStorageService storage) {
        this.storage = storage;
    }

   /** @return URL của bản chép trong kho hệ thống */
    public String store(LoadedSceneImage image) {
        // Luôn giải mã rồi mã hóa lại: bỏ siêu dữ liệu và phần dữ liệu thừa gắn sau ảnh, kiểm được ảnh đọc được thật.
        boolean jpeg = "image/jpeg".equals(image.mediaType());
        String extension = jpeg ? "jpg" : "png";
        return storage.upload("uploads/" + UUID.randomUUID() + "." + extension, reEncode(image.bytes(), extension),
                jpeg ? "image/jpeg" : "image/png");
    }

    private static byte[] reEncode(byte[] bytes, String format) {
        try {
            BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(bytes));
            var out = new ByteArrayOutputStream();
            if (decoded == null || !ImageIO.write(decoded, format, out)) throw invalid(null);
            return out.toByteArray();
        } catch (IOException e) {
            throw invalid(e);
        }
    }

    private static ApiException invalid(Throwable cause) {
        return new ApiException(ErrorCode.VALIDATION_ERROR, "Ảnh không đọc được, vui lòng chọn ảnh khác.", cause);
    }
}
