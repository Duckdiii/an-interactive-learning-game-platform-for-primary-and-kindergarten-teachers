package com.aigameplatform.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;

/** Kiểm duyệt đầu vào ở prod là giá trị cố định: xóa khóa này thì MODERATION_REQUIRED=false tắt được kiểm duyệt. */
class ProdProfileModerationTest {

    @Test
    void prodProfilePinsModerationRequiredToLiteralTrue() {
        var yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application-prod.yml"));
        Properties props = yaml.getObject();

        assertThat(props.getProperty("app.moderation.required")).isEqualTo("true");
    }
}
