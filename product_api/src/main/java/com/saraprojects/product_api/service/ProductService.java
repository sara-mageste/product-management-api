package com.saraprojects.product_api.service;

import com.saraprojects.product_api.enums.ProductCategory;
import com.saraprojects.product_api.enums.ProductStatus;
import com.saraprojects.product_api.dto.ProductDTO;
import com.saraprojects.product_api.exception.ConflictException;
import com.saraprojects.product_api.exception.ResourceNotFoundException;
import com.saraprojects.product_api.model.Product;
import com.saraprojects.product_api.repository.ProductRepository;
import com.saraprojects.product_api.specification.ProductSpecification;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository repository;
    private final NotificationService notificationService;
    private final PromotionService promotionService;

    private ProductDTO buildProductDTO(Product product) {

        ProductDTO dto = new ProductDTO(product);
        dto.setOriginalPrice(product.getPrice());

        var promotion = promotionService.getActivePromotionForProduct(product);

        if (promotion != null) {
            BigDecimal discount = promotion.getDiscountPercentage()
                    .divide(BigDecimal.valueOf(100), 10, RoundingMode.HALF_UP);

            BigDecimal discountedPrice = product.getPrice()
                    .multiply(BigDecimal.ONE.subtract(discount))
                    .setScale(2, RoundingMode.HALF_UP);

            dto.setPrice(discountedPrice);
            dto.setDiscountPercentage(promotion.getDiscountPercentage());
        } else {
            dto.setPrice(product.getPrice().setScale(2, RoundingMode.HALF_UP));
            dto.setDiscountPercentage(null);
        }
        return dto;
    }

    private Pageable buildPageable (int page, int size, String sortBy){
        try{
            String[] sortParams = sortBy.split(",");
            String sortField = sortParams[0];
            Sort.Direction sortDirection = Sort.Direction.ASC;

            if (sortParams.length > 1 && sortParams[1].equalsIgnoreCase("desc")) {
                sortDirection = Sort.Direction.DESC;
            }

            return PageRequest.of(page, size, Sort.by(sortDirection, sortField));

        } catch (Exception e) {
            return PageRequest.of(page, size, Sort.by("name").ascending());
        }
    }

    private Map<String, Object> buildResponse (Page<Product> pageProducts, String sortBy){
        List<ProductDTO> products = pageProducts.getContent()
                .stream()
                .map(this::buildProductDTO)
                .toList();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("products", products);
        response.put("currentPage", pageProducts.getNumber());
        response.put("totalItems", pageProducts.getTotalElements());
        response.put("totalPages", pageProducts.getTotalPages());
        response.put("pageSize", pageProducts.getSize());
        response.put("sortBy", sortBy);

        return response;
    }
    //Unified Search + Filter + Pagination
    public Map<String, Object> getProducts(
            String search,
            List<ProductCategory> categories,
            ProductStatus status,
            int page,
            int size,
            String sortBy
    ){
        Pageable pageable = buildPageable(page, size, sortBy);

        Specification<Product> spec = ProductSpecification.filter(search, categories, status);
        Page<Product> pageProducts = repository.findAll(spec, pageable);

        return buildResponse(pageProducts, sortBy);
    }

    // Return all products (without pagination)
    public List<ProductDTO> getAllProducts() {
        return repository.findAll().stream()
                .map(this::buildProductDTO)
                .toList();
    }

    // Find product by ID
    public ProductDTO getProductById(Long id) {
        Product product = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + id));
        return buildProductDTO(product);
    }

    // Create new product
    public ProductDTO createProduct(ProductDTO dto) {
        if (repository.existsByCode(dto.getCode())) {
            throw new ConflictException("Product code already exists");
        }

        Product product = dto.toEntity();
        product.setPrice(product.getPrice().setScale(2, RoundingMode.HALF_UP));

        Product saved = repository.save(product);

        if (saved.getQuantity() < 10) {
            notificationService.createLowStockNotification(saved);
        }

        return buildProductDTO(saved);
    }

    // Update existing product
    public ProductDTO updateProduct(Long id, ProductDTO dto) {
        Product existing = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + id));

        if (!existing.getCode().equals(dto.getCode()) && repository.existsByCode(dto.getCode())) {
            throw new ConflictException("Product code already exists");
        }

        existing.setName(dto.getName());
        existing.setDescription(dto.getDescription());
        existing.setPrice(dto.getPrice().setScale(2, RoundingMode.HALF_UP));
        existing.setQuantity(dto.getQuantity());
        existing.setCategory(dto.getCategory());
        existing.setStatus(dto.getStatus());
        existing.setImageUrl(dto.getImageUrl());
        existing.setCode(dto.getCode());

        Product updated = repository.save(existing);

        if (updated.getQuantity() < 10) {
            notificationService.createLowStockNotification(updated);
        } else {
            notificationService.resolveLowStockNotifications(updated.getId());
        }
        return buildProductDTO(updated);
    }

    // Delete product
    @Transactional
    public void deleteProduct(Long id) {
        if (!repository.existsById(id)) {
            throw new ResourceNotFoundException("Product not found with ID: " + id);
        }
        promotionService.removePromotionsForProducts(List.of(id));
        repository.deleteById(id);
    }

    @Transactional
    // Delete selected products
    public void deleteProducts(List<Long> ids) {
        promotionService.removePromotionsForProducts(ids);
        repository.deleteAllById(ids);
    }
}
