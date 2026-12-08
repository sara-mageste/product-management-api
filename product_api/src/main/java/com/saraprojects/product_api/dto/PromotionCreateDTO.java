package com.saraprojects.product_api.dto;

import com.saraprojects.product_api.enums.ProductCategory;
import com.saraprojects.product_api.enums.PromotionTargetType;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PromotionCreateDTO(

        @NotNull
        PromotionTargetType targetType,

        Long productId,

        ProductCategory category,

        @NotNull
        BigDecimal discountPercentage,

        @NotNull
        LocalDateTime startDate,

        @NotNull
        LocalDateTime endDate

) {
}