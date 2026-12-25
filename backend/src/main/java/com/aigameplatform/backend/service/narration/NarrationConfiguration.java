package com.aigameplatform.backend.service.narration;

import com.aigameplatform.backend.entity.enums.ServiceName;
import com.aigameplatform.backend.service.usage.UsageRecorder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration
public class NarrationConfiguration {
    @Bean
    RestClient.Builder narrationRestClientBuilder() {
        return RestClient.builder();
    }

    // Builder riêng: builder trên còn dùng cho Supabase Storage, không được tính là gọi giọng đọc.
    @Bean
    RestClient.Builder viettelRestClientBuilder(UsageRecorder usage) {
        return RestClient.builder().requestInterceptor(usage.interceptor(ServiceName.TTS));
    }
}
