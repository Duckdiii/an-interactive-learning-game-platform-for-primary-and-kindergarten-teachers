package com.aigameplatform.backend.service.narration;

import java.io.IOException;
import java.io.InputStream;
import java.text.Normalizer;
import java.util.Map;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

@Component
public class ElevenLabsTtsClient {
    /** Học sinh tiểu học mới học tiếng Anh: đọc chậm hơn mặc định (khoảng cho phép 0.7-1.2) để nghe rõ. */
    private static final double SPEED = 0.85;
    private final RestClient restClient;
    private final String endpoint;
    private final String apiKey;
    private final String voiceId;
    private final String modelId;
    private final Mp3AudioValidator validator;

    public ElevenLabsTtsClient(@Qualifier("elevenLabsRestClientBuilder") RestClient.Builder builder,
            @Value("${app.narration.elevenlabs.endpoint}") String endpoint,
            @Value("${app.narration.elevenlabs.api-key:}") String apiKey,
            @Value("${app.narration.elevenlabs.voice-id}") String voiceId,
            @Value("${app.narration.elevenlabs.model-id}") String modelId,
            Mp3AudioValidator validator) {
        this.restClient = builder.build();
        this.endpoint = endpoint;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.voiceId = voiceId == null ? "" : voiceId.trim();
        this.modelId = modelId == null ? "" : modelId.trim();
        this.validator = validator;
    }

    public SynthesizedAudio synthesizeEnglish(String sourceText) {
        return synthesize(sourceText, SPEED);
    }

    /** Câu khen/nhắc: giữ tốc độ thường vì frontend đã tự phát chậm "Correct!". */
    SynthesizedAudio synthesizeEnglishAtNormalSpeed(String sourceText) {
        return synthesize(sourceText, 1.0);
    }

    private SynthesizedAudio synthesize(String sourceText, double speed) {
        if (sourceText == null || sourceText.isBlank())
            throw new IllegalArgumentException("Narration text is required");
        String text = Normalizer.normalize(sourceText.trim(), Normalizer.Form.NFC);
        if (text.codePointCount(0, text.length()) > ViettelTtsClient.MAX_TEXT_CODEPOINTS)
            throw new IllegalArgumentException("Narration text exceeds 300 Unicode characters");
        if (apiKey.isBlank()) throw new IllegalStateException("Configure ELEVENLABS_API_KEY before generating narration");
        if (voiceId.isBlank()) throw new IllegalStateException("Configure ELEVENLABS_VOICE_ID before generating narration");
        if (modelId.isBlank()) throw new IllegalStateException("Configure ELEVENLABS_MODEL_ID before generating narration");

        String requestUri = UriComponentsBuilder.fromUriString(endpoint)
                .pathSegment(voiceId)
                .queryParam("output_format", "mp3_44100_64")
                .queryParam("enable_logging", false)
                .build().encode().toUriString();
        byte[] audio = restClient.post().uri(requestUri)
                .header("xi-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.valueOf("audio/mpeg"))
                .body(Map.of("text", text, "model_id", modelId, "voice_settings", Map.of("speed", speed)))
                .exchange((request, response) -> {
                    try (response) {
                        if (!response.getStatusCode().is2xxSuccessful())
                            throw new IllegalStateException("ElevenLabs TTS returned HTTP "
                                    + response.getStatusCode().value());
                        if (response.getHeaders().getContentLength() > Mp3AudioValidator.MAX_FILE_BYTES)
                            throw oversizedAudio();
                        return readBoundedAudio(response.getBody());
                    }
                });
        return new SynthesizedAudio(audio, validator.validate(audio));
    }

    static byte[] readBoundedAudio(InputStream body) {
        try {
            byte[] audio = body.readNBytes(Mp3AudioValidator.MAX_FILE_BYTES + 1);
            if (audio.length > Mp3AudioValidator.MAX_FILE_BYTES) throw oversizedAudio();
            return audio;
        } catch (IOException failure) {
            throw new IllegalStateException("Unable to read ElevenLabs TTS audio response", failure);
        }
    }

    private static IllegalArgumentException oversizedAudio() {
        return new IllegalArgumentException("MP3 exceeds 256 KiB per file");
    }

    String voiceId() {
        return voiceId;
    }

    String modelId() {
        return modelId;
    }
}
