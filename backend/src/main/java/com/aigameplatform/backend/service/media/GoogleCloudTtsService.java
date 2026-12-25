package com.aigameplatform.backend.service.media;

import com.aigameplatform.backend.dto.media.SpeechRegion;
import com.aigameplatform.backend.dto.media.SpeechVoice;
import com.aigameplatform.backend.entity.enums.ServiceName;
import com.aigameplatform.backend.service.usage.UsageRecorder;

import com.google.cloud.texttospeech.v1.AudioConfig;
import com.google.cloud.texttospeech.v1.AudioEncoding;
import com.google.cloud.texttospeech.v1.SsmlVoiceGender;
import com.google.cloud.texttospeech.v1.SynthesisInput;
import com.google.cloud.texttospeech.v1.SynthesizeSpeechResponse;
import com.google.cloud.texttospeech.v1.TextToSpeechClient;
import com.google.cloud.texttospeech.v1.VoiceSelectionParams;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class GoogleCloudTtsService implements TtsService {
    private static final Logger log = LoggerFactory.getLogger(GoogleCloudTtsService.class);
    private final TextToSpeechClient ttsClient;

    private final UsageRecorder usage;

    public GoogleCloudTtsService(TextToSpeechClient ttsClient) {
        this(ttsClient, UsageRecorder.NONE);
    }

    public GoogleCloudTtsService(TextToSpeechClient ttsClient, UsageRecorder usage) {
        this.ttsClient = ttsClient;
        this.usage = usage;
    }

    @Override
    public byte[] synthesizeSpeech(String text, String languageCode) {
        return synthesizeSpeech(text, languageCode, SpeechVoice.FEMALE, SpeechRegion.NORTH);
    }

    @Override
    public byte[] synthesizeSpeech(String text, String languageCode, SpeechVoice gender) {
        return synthesizeSpeech(text, languageCode, gender, SpeechRegion.NORTH);
    }

    @Override
    public byte[] synthesizeSpeech(String text, String languageCode, SpeechVoice gender, SpeechRegion region) {
        if (text == null || text.isBlank()) {
            return new byte[0];
        }
        String lang = (languageCode != null && !languageCode.isBlank()) ? languageCode : "vi-VN";
        SpeechVoice effectiveGender = gender == null ? SpeechVoice.FEMALE : gender;
        SpeechRegion effectiveRegion = region == null ? SpeechRegion.NORTH : region;
        SynthesisInput input = SynthesisInput.newBuilder().setText(text).build();
        VoiceSelectionParams voice = VoiceSelectionParams.newBuilder()
                .setLanguageCode(lang)
                .setName(resolveVietnameseVoiceName(effectiveGender, effectiveRegion))
                .setSsmlGender(effectiveGender == SpeechVoice.MALE ? SsmlVoiceGender.MALE : SsmlVoiceGender.FEMALE)
                .build();
        AudioConfig audioConfig = AudioConfig.newBuilder()
                .setAudioEncoding(AudioEncoding.MP3)
                .setSpeakingRate(0.9)
                .build();

        log.debug("Synthesizing speech for text length {} in language {} (region={}, gender={})",
                text.length(), lang, effectiveRegion, effectiveGender);
        SynthesizeSpeechResponse response = null;
        try {
            response = ttsClient.synthesizeSpeech(input, voice, audioConfig);
        } finally {
            usage.record(ServiceName.TTS, response != null, null, null);
        }
        return response.getAudioContent().toByteArray();
    }

    /**
     * Ánh xạ vùng miền và giới tính sang các giọng {@code vi-VN} khả dụng của Google Cloud TTS:
     * Bắc dùng Wavenet-A/B (mặc định), Trung dùng Neural2-A/D, Nam dùng Wavenet-C/D.
     */
    static String resolveVietnameseVoiceName(SpeechVoice gender, SpeechRegion region) {
        boolean male = gender == SpeechVoice.MALE;
        return switch (region) {
            case CENTRAL -> male ? "vi-VN-Neural2-D" : "vi-VN-Neural2-A";
            case SOUTH -> male ? "vi-VN-Wavenet-D" : "vi-VN-Wavenet-C";
            case NORTH -> male ? "vi-VN-Wavenet-B" : "vi-VN-Wavenet-A";
        };
    }
}
