package com.aigameplatform.backend.controller;

import com.aigameplatform.backend.service.play.QuizSpeech;
import com.aigameplatform.backend.service.play.StudentPlayService;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class QuizSpeechController {
    private final StudentPlayService play;
    private final QuizSpeech speech;

    public QuizSpeechController(StudentPlayService play, QuizSpeech speech) {
        this.play = play;
        this.speech = speech;
    }

    @PostMapping("/api/sessions/{sessionId}/questions/{questionId}/audio/{part}")
    public ResponseEntity<byte[]> audio(@PathVariable String sessionId, @PathVariable String questionId,
            @PathVariable String part, @RequestHeader("X-Participant-Id") String participantId) {
        var source = play.quizSpeech(sessionId, participantId, questionId, part);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("audio/mpeg"))
                .cacheControl(CacheControl.noStore())
                .body(speech.audio(source));
    }
}
