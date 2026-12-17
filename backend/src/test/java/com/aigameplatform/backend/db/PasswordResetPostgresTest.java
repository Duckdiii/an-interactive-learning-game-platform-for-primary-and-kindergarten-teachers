package com.aigameplatform.backend.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.aigameplatform.backend.entity.PasswordResetToken;
import com.aigameplatform.backend.entity.Teacher;
import com.aigameplatform.backend.repository.PasswordResetTokenRepository;
import com.aigameplatform.backend.repository.TeacherRepository;
import com.aigameplatform.backend.security.RefreshTokenCodec;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@AutoConfigureMockMvc
class PasswordResetPostgresTest extends AbstractPostgresTest {

    private static final String RESET_PATH = "/api/auth/reset-password";
    private static final String NEW_PASSWORD = "ChangedPass1!";

    @Autowired MockMvc mvc;
    @Autowired Clock clock;
    @Autowired TeacherRepository teachers;
    @Autowired PasswordResetTokenRepository tokens;
    @Autowired RefreshTokenCodec codec;
    @Autowired PasswordEncoder encoder;

    @Test
    void checkingDoesNotConsumeTheLinkAndSavingStillRejectsAnExpiredOrUsedToken() throws Exception {
        Teacher teacher = new Teacher();
        teacher.setEmail(UUID.randomUUID() + "@example.test");
        teacher.setFullName("Giáo viên");
        teacher.setPasswordHash(encoder.encode("OriginalPass1!"));
        teacher = teachers.saveAndFlush(teacher);
        String originalHash = teacher.getPasswordHash();

        String expired = issue(teacher);
        validate(expired).andExpect(status().isNoContent());
        var stored = tokens.findOneByTokenHash(codec.hash(expired)).orElseThrow();
        stored.setCreatedAt(LocalDateTime.now(clock).minusMinutes(31));
        stored.setExpiresAt(stored.getCreatedAt().plusMinutes(30));
        tokens.saveAndFlush(stored);

        String invalidResponse = rejected(validate(expired));
        assertThat(rejected(validate(codec.generate()))).isEqualTo(invalidResponse);
        assertThat(rejected(reset(expired))).isEqualTo(invalidResponse);
        assertThat(teachers.findById(teacher.getId()).orElseThrow().getPasswordHash()).isEqualTo(originalHash);

        String fresh = issue(teacher);
        validate(fresh).andExpect(status().isNoContent()).andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"));
        validate(fresh).andExpect(status().isNoContent());
        reset(fresh).andExpect(status().isNoContent());
        assertThat(encoder.matches(NEW_PASSWORD, teachers.findById(teacher.getId()).orElseThrow().getPasswordHash())).isTrue();
        assertThat(rejected(validate(fresh))).isEqualTo(invalidResponse);
        assertThat(rejected(reset(fresh))).isEqualTo(invalidResponse);
    }

    private String issue(Teacher teacher) {
        String raw = codec.generate();
        LocalDateTime now = LocalDateTime.now(clock);
        PasswordResetToken token = new PasswordResetToken();
        token.setTeacher(teacher);
        token.setTokenHash(codec.hash(raw));
        token.setCreatedAt(now);
        token.setExpiresAt(now.plusMinutes(30));
        tokens.saveAndFlush(token);
        return raw;
    }

    private ResultActions validate(String raw) throws Exception {
        return mvc.perform(post(RESET_PATH + "/validate").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + raw + "\"}"));
    }

    private ResultActions reset(String raw) throws Exception {
        return mvc.perform(post(RESET_PATH).contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + raw + "\",\"newPassword\":\"" + NEW_PASSWORD + "\"}"));
    }

    private static String rejected(ResultActions result) throws Exception {
        return result.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
                .andReturn().getResponse().getContentAsString();
    }
}
