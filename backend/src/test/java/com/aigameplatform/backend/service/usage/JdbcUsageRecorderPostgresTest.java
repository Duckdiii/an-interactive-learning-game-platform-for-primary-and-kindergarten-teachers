package com.aigameplatform.backend.service.usage;

import static org.assertj.core.api.Assertions.assertThat;

import com.aigameplatform.backend.db.AbstractPostgresTest;
import com.aigameplatform.backend.entity.ServiceUsageRecord;
import com.aigameplatform.backend.entity.enums.ServiceName;
import com.aigameplatform.backend.repository.ServiceUsageRecordRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class JdbcUsageRecorderPostgresTest extends AbstractPostgresTest {

    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private ServiceUsageRecordRepository repository;

    @Test
    void addsUpOneRowPerServiceAndDay() {
        var recorder = new JdbcUsageRecorder(jdbc, Runnable::run,
                Clock.fixed(Instant.parse("2001-02-03T04:05:06Z"), ZoneOffset.UTC));

        recorder.record(ServiceName.GENERATIVE_AI, true, null, null);
        recorder.record(ServiceName.GENERATIVE_AI, true, 100, 0.5);
        recorder.record(ServiceName.GENERATIVE_AI, false, null, null);

        ServiceUsageRecord row = repository
                .findByServiceNameAndRecordDate(ServiceName.GENERATIVE_AI, LocalDate.of(2001, 2, 3)).orElseThrow();
        assertThat(row.getRequests()).isEqualTo(3);
        assertThat(row.getSuccessCount()).isEqualTo(2);
        assertThat(row.getFailureCount()).isEqualTo(1);
        assertThat(row.getTokensUsed()).isEqualTo(100);
        assertThat(row.getCost()).isEqualTo(0.5);
    }
}
