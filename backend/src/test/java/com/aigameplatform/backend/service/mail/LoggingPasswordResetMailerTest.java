package com.aigameplatform.backend.service.mail;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

class LoggingPasswordResetMailerTest {

    private static final String LINK = "http://localhost/reset?token=SECRET";

    private static String logged(boolean logLink) {
        Logger logger = (Logger) LoggerFactory.getLogger(LoggingPasswordResetMailer.class);
        var appender = new ListAppender<ILoggingEvent>();
        appender.start();
        logger.addAppender(appender);
        try {
            new LoggingPasswordResetMailer(logLink).sendResetLink("a@example.com", "A", LINK);
            return appender.list.stream().map(ILoggingEvent::getFormattedMessage).reduce("", String::concat);
        } finally {
            logger.detachAppender(appender);
        }
    }

    @Test
    void theResetTokenStaysOutOfTheLogByDefault() {
        assertThat(logged(false)).doesNotContain("SECRET").contains("a@example.com");
    }

    @Test
    void theLinkIsPrintedOnlyWhenExplicitlyEnabled() {
        assertThat(logged(true)).contains(LINK);
    }
}
