package com.saraprojects.product_api.controller;

import com.saraprojects.product_api.model.User;
import com.saraprojects.product_api.repository.UserRepository;
import com.saraprojects.product_api.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PromotionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User sampleUser;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();

        sampleUser = User.builder()
                .name("Protected User")
                .email("protected-promo@example.com")
                .employeeCode("EMP-5002")
                .password(passwordEncoder.encode("password123"))
                .avatarId(1)
                .build();

        userRepository.save(sampleUser);
    }

    @Test
    void createPromotion_emptyBody_returns400() throws Exception {
        String validToken = jwtService.generateAccessToken(sampleUser);

        mockMvc.perform(post("/api/promotions")
                        .header("Authorization", "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Validation Error"))
                .andExpect(jsonPath("$.message").value("Invalid request data"))
                .andExpect(jsonPath("$.validationErrors", hasSize(4)));
    }

    @Test
    void createPromotion_incompleteBody_returns400() throws Exception {
        String validToken = jwtService.generateAccessToken(sampleUser);

        mockMvc.perform(post("/api/promotions")
                        .header("Authorization", "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\": \"PRODUCT\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Validation Error"))
                .andExpect(jsonPath("$.message").value("Invalid request data"))
                .andExpect(jsonPath("$.validationErrors", hasSize(3)));
    }
}
