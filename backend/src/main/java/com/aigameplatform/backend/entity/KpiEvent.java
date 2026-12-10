package com.aigameplatform.backend.entity;

import com.aigameplatform.backend.entity.enums.KpiEventType;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "kpi_events")
@Getter
@Setter
@NoArgsConstructor
public class KpiEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private KpiEventType type;

    private String teacherId;

    private String gameId;

    @Column(nullable = false)
    private boolean success;

    private Long durationMs;

    private Integer fieldCount;

    @Column(nullable = false)
    private Instant createdAt;
}
