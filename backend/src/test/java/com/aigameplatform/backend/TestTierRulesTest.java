package com.aigameplatform.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import java.util.stream.Stream;
import org.junit.jupiter.api.Tag;
import org.springframework.test.context.BootstrapWith;

/**
 * Tầng test (docs/testing/strategy.md): test khởi động cả app hoặc dùng Postgres thật phải gắn {@code @Tag("integration")},
 * để tầng Unit ({@code -DexcludedGroups=integration}) chạy nhanh và không cần Docker.
 */
@AnalyzeClasses(packages = "com.aigameplatform.backend")
class TestTierRulesTest {

    // Mọi annotation khởi động app của Spring Boot (@SpringBootTest, @WebMvcTest, @JdbcTest..., kể cả annotation tự ghép)
    // đều mang @BootstrapWith; @SpringJUnitConfig thì không nên vẫn là Unit.
    // shortcut: container tự tạo bằng tay, không có @Testcontainers, thì lọt; bắt theo package khi có test kiểu đó.
    private static boolean bootsAppOrContainer(JavaClass c) {
        return c.isAnnotatedWith(BootstrapWith.class) || c.isMetaAnnotatedWith(BootstrapWith.class)
                || c.isAnnotatedWith("org.testcontainers.junit.jupiter.Testcontainers");
    }

    @ArchTest
    static final ArchRule appAndDatabaseTestsAreTaggedIntegration = classes()
            .that(DescribedPredicate.describe("boot the application or a database container",
                    (JavaClass c) -> selfAndSuperclasses(c).anyMatch(TestTierRulesTest::bootsAppOrContainer)))
            .should(new ArchCondition<JavaClass>("be tagged @Tag(\"integration\")") {
                @Override
                public void check(JavaClass c, ConditionEvents events) {
                    boolean tagged = selfAndSuperclasses(c).anyMatch(k -> k.tryGetAnnotationOfType(Tag.class)
                            .map(tag -> "integration".equals(tag.value())).orElse(false));
                    events.add(new SimpleConditionEvent(c, tagged, c.getName() + " thiếu @Tag(\"integration\")"));
                }
            });

    private static Stream<JavaClass> selfAndSuperclasses(JavaClass c) {
        return Stream.concat(Stream.of(c), c.getAllRawSuperclasses().stream());
    }
}
