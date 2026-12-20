package com.aigameplatform.backend.service.curriculum;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import com.aigameplatform.backend.service.curriculum.CurriculumConstraints.Carry;
import com.aigameplatform.backend.service.curriculum.CurriculumConstraints.Skill;
import java.text.Normalizer;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;
import net.jqwik.api.constraints.IntRange;
import net.jqwik.api.constraints.LongRange;
import net.jqwik.api.constraints.StringLength;

/**
 * Property-based tests cho {@link CurriculumTopicParser}: quét bất biến trên hàng trăm đầu vào
 * ngẫu nhiên (chuỗi lạ, tràn số, Unicode NFC/NFD, khoảng ngược, phủ định, số thập phân/âm).
 */
class CurriculumTopicParserPropertyTest {

    private final CurriculumTopicParser parser = new CurriculumTopicParser();

    @Property(tries = 200)
    void neverThrowsOnArbitraryInput(@ForAll String rawInput) {
        assertThatCode(() -> parser.parse(rawInput)).doesNotThrowAnyException();
    }

    @Property(tries = 100)
    void oversizedTopicsAlwaysRequireClarification(
            @ForAll @StringLength(min = 2001, max = 2200) String oversized) {
        var parsed = parser.parse(oversized);
        assertThat(parsed.needsClarification()).isTrue();
        assertThat(parsed.requirements()).isEmpty();
    }

    @Property(tries = 100)
    void unicodeNfcAndNfdProduceIdenticalResults(@ForAll("validTopics") String topic) {
        String nfc = Normalizer.normalize(topic, Normalizer.Form.NFC);
        String nfd = Normalizer.normalize(topic, Normalizer.Form.NFD);
        assertThat(parser.parse(nfd)).isEqualTo(parser.parse(nfc));
    }

    @Property(tries = 100)
    void validPilotArithmeticTopicIsParsedWithoutClarification(
            @ForAll("arithmeticOps") String op,
            @ForAll("carryPhrases") String carryPhrase,
            @ForAll @LongRange(min = 0, max = 1_000_000) long max) {
        String topic = ("phép " + op + " " + carryPhrase + " trong phạm vi " + max).replaceAll("\\s+", " ");
        var parsed = parser.parse(topic);

        assertThat(parsed.needsClarification()).isFalse();
        assertThat(parsed.supportsPilotArithmetic()).isTrue();
        assertThat(parsed.requirements()).hasSize(1);
        var req = parsed.requirements().getFirst();
        assertThat(req.skill()).isEqualTo(op.equals("cộng") ? Skill.ADD : Skill.SUBTRACT);
        assertThat(req.maxNumber()).isEqualTo(max);
        if (carryPhrase.equals("không nhớ")) {
            assertThat(req.carry()).isEqualTo(Carry.NO_CARRY);
        } else if (carryPhrase.equals("có nhớ")) {
            assertThat(req.carry()).isEqualTo(Carry.WITH_CARRY);
        } else {
            assertThat(req.carry()).isEqualTo(Carry.UNSPECIFIED);
        }
    }

    @Property(tries = 100)
    void invertedNumericRangeAlwaysRequiresClarification(
            @ForAll @LongRange(min = 1, max = 100_000) long start,
            @ForAll @LongRange(min = 0, max = 99_999) long delta) {
        long end = Math.max(0, start - 1 - (delta % start));
        String topic = "phép cộng từ " + start + " đến " + end;
        var parsed = parser.parse(topic);

        assertThat(parsed.needsClarification()).isTrue();
    }

    @Property(tries = 100)
    void decimalsAndNegativesAlwaysRequireClarification(
            @ForAll @IntRange(min = 0, max = 999) int whole,
            @ForAll @IntRange(min = 0, max = 99) int frac,
            @ForAll("decimalSeparators") String sep) {
        assertThat(parser.parse("phép cộng trong phạm vi " + whole + sep + frac).needsClarification()).isTrue();
        assertThat(parser.parse("phép trừ -" + (whole + 1)).needsClarification()).isTrue();
    }

    @Property(tries = 50)
    void overflowingNumbersNeverThrowAndRequireClarification(
            @ForAll @StringLength(min = 19, max = 35) @net.jqwik.api.constraints.NumericChars String tailDigits) {
        // Bắt đầu bằng '9' kèm >= 19 chữ số để chắc chắn vượt Long.MAX_VALUE (không bị shrink thành toàn số 0).
        var parsed = parser.parse("phép cộng trong phạm vi 9" + tailDigits);
        assertThat(parsed.needsClarification()).isTrue();
    }

    @Provide
    Arbitrary<String> arithmeticOps() {
        return Arbitraries.of("cộng", "trừ");
    }

    @Provide
    Arbitrary<String> carryPhrases() {
        return Arbitraries.of("", "không nhớ", "có nhớ");
    }

    @Provide
    Arbitrary<String> decimalSeparators() {
        return Arbitraries.of(".", ",");
    }

    @Provide
    Arbitrary<String> validTopics() {
        return Arbitraries.of(
                "Phép cộng không nhớ trong phạm vi 100",
                "Phép trừ có nhớ trong phạm vi 20",
                "Nhận biết hình vuông và hình tam giác",
                "Đo độ dài bằng cm",
                "Xem lịch và ngày trong tuần",
                "Đọc giờ đúng");
    }
}
