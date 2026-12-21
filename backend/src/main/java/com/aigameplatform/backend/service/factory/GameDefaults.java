package com.aigameplatform.backend.service.factory;

import com.aigameplatform.backend.entity.enums.GameType;
import com.aigameplatform.backend.entity.enums.GradeLevel;
import java.util.EnumMap;
import java.util.Map;

/** Giá trị mặc định Backend gán khi dựng game; giáo viên vẫn sửa được từng màn trong Workspace. */
public final class GameDefaults {

    private static final int SINGLE_ANSWER_POINTS = 10;
    private static final int MULTI_ELEMENT_POINTS = 20;

    /** Thời gian mỗi màn (giây) trước khi nhân theo khối lớp. */
    private static final Map<GameType, Integer> BASE_TIME_SECONDS = new EnumMap<>(GameType.class);
    private static final Map<GameType, Integer> POINTS = new EnumMap<>(GameType.class);
    /** Trẻ nhỏ cần nhiều thời gian hơn. */
    private static final Map<GradeLevel, Double> TIME_MULTIPLIER = new EnumMap<>(GradeLevel.class);
    /** Trẻ nhỏ chạm kém chính xác nên vùng chạm được nới rộng. */
    private static final Map<GradeLevel, Double> HITBOX_SCALE = new EnumMap<>(GradeLevel.class);
    private static final double PLAY_TIME_SHARE = 0.6;
    private static final int TRANSITION_SECONDS = 5;

    static {
        BASE_TIME_SECONDS.put(GameType.QUIZ, 30);
        BASE_TIME_SECONDS.put(GameType.AUDIO_VISUAL_MATCH, 20);
        BASE_TIME_SECONDS.put(GameType.ODD_ONE_OUT, 30);
        BASE_TIME_SECONDS.put(GameType.SPOT_THE_TARGET, 45);
        BASE_TIME_SECONDS.put(GameType.WORD_SCRAMBLE, 40);
        BASE_TIME_SECONDS.put(GameType.MATCHING, 60);
        BASE_TIME_SECONDS.put(GameType.MEMORY_CARD, 90);
        BASE_TIME_SECONDS.put(GameType.DRAG_DROP, 60);
        BASE_TIME_SECONDS.put(GameType.ORDERING, 60);
        BASE_TIME_SECONDS.put(GameType.VISUAL_CLOZE, 30);

        POINTS.put(GameType.QUIZ, SINGLE_ANSWER_POINTS);
        POINTS.put(GameType.AUDIO_VISUAL_MATCH, SINGLE_ANSWER_POINTS);
        POINTS.put(GameType.ODD_ONE_OUT, SINGLE_ANSWER_POINTS);
        POINTS.put(GameType.SPOT_THE_TARGET, SINGLE_ANSWER_POINTS);
        POINTS.put(GameType.WORD_SCRAMBLE, SINGLE_ANSWER_POINTS);
        POINTS.put(GameType.VISUAL_CLOZE, SINGLE_ANSWER_POINTS);
        POINTS.put(GameType.MATCHING, MULTI_ELEMENT_POINTS);
        POINTS.put(GameType.MEMORY_CARD, MULTI_ELEMENT_POINTS);
        POINTS.put(GameType.DRAG_DROP, MULTI_ELEMENT_POINTS);
        POINTS.put(GameType.ORDERING, MULTI_ELEMENT_POINTS);

        for (GradeLevel grade : GradeLevel.values()) {
            TIME_MULTIPLIER.put(grade, 1.0);
            HITBOX_SCALE.put(grade, 1.0);
        }
        TIME_MULTIPLIER.put(GradeLevel.KINDERGARTEN, 1.5);
        TIME_MULTIPLIER.put(GradeLevel.GRADE_1, 1.25);
        HITBOX_SCALE.put(GradeLevel.KINDERGARTEN, 1.5);
        HITBOX_SCALE.put(GradeLevel.GRADE_1, 1.5);
    }

    private GameDefaults() {
    }

    public static int timeLimitSeconds(GameType type, GradeLevel grade) {
        return (int) Math.ceil(dslDefault(BASE_TIME_SECONDS, type) * TIME_MULTIPLIER.get(grade));
    }

    /**
     * Thời gian chơi ước tính mỗi câu (giây) để tính số câu gợi ý theo ngân sách thời gian: bé thường xong trước giới hạn
     * {@link #timeLimitSeconds}, nên lấy 60% giới hạn cộng thời gian chuyển câu. Chỉ là ước lượng, chỉnh khi có số đo thật.
     */
    public static int estimatedPlaySeconds(GameType type, GradeLevel grade) {
        return (int) Math.ceil(timeLimitSeconds(type, grade) * PLAY_TIME_SHARE) + TRANSITION_SECONDS;
    }

    public static int points(GameType type) {
        return dslDefault(POINTS, type);
    }

    /** Mặc định chỉ có cho 10 loại DSL; CUSTOM (CPF) không có thời gian/điểm theo câu. */
    private static int dslDefault(Map<GameType, Integer> table, GameType type) {
        Integer value = table.get(type);
        if (value == null) throw new IllegalArgumentException("Không có mặc định DSL cho loại game " + type);
        return value;
    }

    public static double hitboxScale(GradeLevel grade) {
        return HITBOX_SCALE.get(grade);
    }
}
