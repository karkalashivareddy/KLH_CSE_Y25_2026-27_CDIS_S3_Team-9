package com.cloudresilience.modules.catalog.api;

import com.cloudresilience.modules.catalog.application.ProductReviewService;
import com.cloudresilience.modules.catalog.application.ProductReviewService.AdminReviewPage;
import com.cloudresilience.modules.catalog.application.ProductReviewService.CustomerReview;
import com.cloudresilience.modules.catalog.application.ProductReviewService.CustomerReviewPage;
import com.cloudresilience.modules.catalog.application.ProductReviewService.PublicReviewPage;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class ProductReviewController {
    public record CreateReviewRequest(@NotNull UUID orderItemId, @Min(1) @Max(5) int rating,
            @Size(min = 1, max = 120) String title, @Size(min = 1, max = 2000) String body) {}
    public record EditReviewRequest(@Min(1) @Max(5) int rating,
            @Size(min = 1, max = 120) String title, @Size(min = 1, max = 2000) String body) {}
    public record ModerationRequest(@Size(min = 1, max = 16) String status,
            @Size(max = 500) String moderationNote) {}

    private final ProductReviewService reviews;

    public ProductReviewController(ProductReviewService reviews) { this.reviews = reviews; }

    @GetMapping("/products/{productId}/reviews")
    public PublicReviewPage publicReviews(@PathVariable UUID productId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return reviews.publicReviews(productId, page, size);
    }

    @PostMapping("/products/{productId}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('CUSTOMER')")
    public CustomerReview create(@PathVariable UUID productId, @Valid @RequestBody CreateReviewRequest request,
            @AuthenticationPrincipal UserPrincipal customer) {
        return reviews.create(customer.id(), productId, request.orderItemId(), request.rating(), request.title(), request.body());
    }

    @GetMapping("/account/reviews")
    @PreAuthorize("hasRole('CUSTOMER')")
    public CustomerReviewPage customerReviews(@AuthenticationPrincipal UserPrincipal customer,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return reviews.customerReviews(customer.id(), page, size);
    }

    @PatchMapping("/account/reviews/{reviewId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    public CustomerReview edit(@PathVariable UUID reviewId, @Valid @RequestBody EditReviewRequest request,
            @AuthenticationPrincipal UserPrincipal customer) {
        return reviews.edit(customer.id(), reviewId, request.rating(), request.title(), request.body());
    }

    @GetMapping("/admin/reviews")
    @PreAuthorize("hasRole('ADMIN')")
    public AdminReviewPage moderationQueue(@RequestParam(defaultValue = "PENDING") String status,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return reviews.moderationQueue(status, page, size);
    }

    @PatchMapping("/admin/reviews/{reviewId}/moderation")
    @PreAuthorize("hasRole('ADMIN')")
    public com.cloudresilience.modules.catalog.application.ProductReviewService.AdminReview moderate(
            @PathVariable UUID reviewId, @Valid @RequestBody ModerationRequest request,
            @AuthenticationPrincipal UserPrincipal admin) {
        return reviews.moderate(admin.id(), reviewId, request.status(), request.moderationNote());
    }
}
