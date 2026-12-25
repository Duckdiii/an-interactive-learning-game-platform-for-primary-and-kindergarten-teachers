package com.aigameplatform.backend.service.usage;

import com.aigameplatform.backend.entity.enums.ServiceName;
import org.springframework.http.client.ClientHttpRequestInterceptor;

/** Ghi một lần gọi dịch vụ ngoài cho trang Giám sát &amp; Chi phí (UC-12). */
public interface UsageRecorder {

    /** Không ghi gì: cho test và context không có database. */
    UsageRecorder NONE = (service, success, tokens, cost) -> { };

    /** {@code tokens} và {@code cost} là null khi không biết. */
    void record(ServiceName service, boolean success, Integer tokens, Double cost);

    /** Đếm mỗi request HTTP đi ra của một RestClient; 2xx là thành công. */
    default ClientHttpRequestInterceptor interceptor(ServiceName service) {
        return (request, body, execution) -> {
            boolean success = false;
            try {
                var response = execution.execute(request, body);
                success = response.getStatusCode().is2xxSuccessful();
                return response;
            } finally {
                record(service, success, null, null);
            }
        };
    }
}
