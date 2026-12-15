package com.aigameplatform.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.service.validation.AbstractGameValidator;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Hai mắt xích trùng @Order thì thứ tự kiểm duyệt phụ thuộc may rủi lúc quét bean. */
class ValidatorOrderTest {

    @Test
    void everyValidatorHasItsOwnOrder() {
        var links = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("com.aigameplatform.backend")
                .stream()
                .filter(c -> c.isAssignableTo(AbstractGameValidator.class) && c.isAnnotatedWith(Component.class))
                .toList();

        // Bean thiếu @Order bị Spring xếp cuối chuỗi, sau lớp an toàn.
        assertThat(links).allMatch(c -> c.isAnnotatedWith(Order.class));
        var orders = links.stream().map(c -> c.getAnnotationOfType(Order.class).value()).toList();

        assertThat(orders).hasSizeGreaterThanOrEqualTo(4).doesNotHaveDuplicates();
    }
}
