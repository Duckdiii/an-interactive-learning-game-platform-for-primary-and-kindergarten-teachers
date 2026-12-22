package com.aigameplatform.backend.service.narration;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.aigameplatform.backend.entity.enums.Subject;
import org.junit.jupiter.api.Test;

class SpeechLanguageTest {
    @Test
    void vietnameseSentenceInEnglishGameUsesVietnameseVoice() {
        assertFalse(SpeechLanguage.isEnglish(Subject.ENGLISH, "Tiếp tục nối các bộ phận cơ thể còn lại nhé."));
        assertFalse(SpeechLanguage.isEnglish(Subject.ENGLISH, "Từ apple nghĩa là gì?"));
    }

    @Test
    void englishSentenceStaysEnglishEvenWithAQuotedVietnameseWord() {
        assertTrue(SpeechLanguage.isEnglish(Subject.ENGLISH, "What is this? It is a hand."));
        assertTrue(SpeechLanguage.isEnglish(Subject.ENGLISH, "Which word means 'con mèo'?"));
        assertTrue(SpeechLanguage.isEnglish(Subject.ENGLISH, "What is 'con mèo'?"));
        assertTrue(SpeechLanguage.isEnglish(Subject.ENGLISH, "I like café."));
        assertFalse(SpeechLanguage.isEnglish(Subject.VIETNAMESE, "hand"));
    }
}
