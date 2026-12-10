package com.aigameplatform.backend.service.game;

import com.aigameplatform.backend.entity.KpiEvent;
import com.aigameplatform.backend.entity.enums.KpiEventType;
import com.aigameplatform.backend.repository.KpiEventRepository;
import java.time.Instant;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

/** Ghi sự kiện đo KPI; số liệu được tính bằng scripts/db/kpi-report.sql. Ghi lỗi không được làm hỏng thao tác của giáo viên. */
@Service
public class KpiRecorder {

    private static final Logger log = LoggerFactory.getLogger(KpiRecorder.class);

    private static final Set<String> NOT_EDITABLE = Set.of("id", "schemaVersion", "gameType");

    private final KpiEventRepository events;

    public KpiRecorder(KpiEventRepository events) {
        this.events = events;
    }

    /** {@code game} là null khi sinh lỗi. */
    public void generated(String teacherId, JsonNode game, long durationMs) {
        KpiEvent event = event(KpiEventType.GENERATE, teacherId, game == null ? null : game.path("gameId").asString(null));
        event.setSuccess(game != null);
        event.setDurationMs(durationMs);
        if (game != null) event.setFieldCount(contentFields(game));
        save(event);
    }

    public void record(KpiEventType type, String teacherId, String gameId) {
        record(type, teacherId, gameId, true);
    }

    public void record(KpiEventType type, String teacherId, String gameId, boolean success) {
        KpiEvent event = event(type, teacherId, gameId);
        event.setSuccess(success);
        save(event);
    }

    private static KpiEvent event(KpiEventType type, String teacherId, String gameId) {
        KpiEvent event = new KpiEvent();
        event.setType(type);
        event.setTeacherId(teacherId);
        event.setGameId(gameId);
        event.setSuccess(true);
        event.setCreatedAt(Instant.now());
        return event;
    }

    private void save(KpiEvent event) {
        try {
            events.save(event);
        } catch (RuntimeException e) {
            log.warn("Không ghi được sự kiện KPI {} ({})", event.getType(), e.getClass().getSimpleName());
        }
    }

    /** Mẫu số KPI-03: số giá trị lá của nội dung game, bỏ trường quản lý và trường giáo viên không sửa được. */
    private static int contentFields(JsonNode node) {
        if (!node.isContainer()) return 1;
        int count = 0;
        if (node.isObject()) {
            for (String name : node.propertyNames()) {
                if (!NOT_EDITABLE.contains(name) && !GameReports.MANAGEMENT_FIELDS.contains(name)) count += contentFields(node.get(name));
            }
        } else {
            for (JsonNode item : node) count += contentFields(item);
        }
        return count;
    }
}
