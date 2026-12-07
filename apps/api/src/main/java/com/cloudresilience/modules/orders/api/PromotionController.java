package com.cloudresilience.modules.orders.api;

import com.cloudresilience.modules.cart.api.GuestCartController;
import com.cloudresilience.modules.cart.application.CartService;
import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.orders.application.PromotionService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/promotions")
public class PromotionController {
    public record QuoteRequest(@NotBlank @Size(max = 32) String code) {}
    private final CartService carts;
    private final PromotionService promotions;

    public PromotionController(CartService carts, PromotionService promotions) {
        this.carts = carts;
        this.promotions = promotions;
    }

    /** Quotes use the session/customer-owned server cart; submitted product IDs or prices are never accepted. */
    @PostMapping("/quote")
    @PreAuthorize("permitAll()")
    public PromotionService.Quote quote(HttpServletRequest request, @AuthenticationPrincipal UserPrincipal customer,
            @Valid @RequestBody QuoteRequest body) {
        var cart = customer != null && customer.roles().contains(com.cloudresilience.modules.identity.domain.RoleName.CUSTOMER)
                ? carts.get(customer.id()) : carts.getGuest(GuestCartController.key(request));
        var lines = cart.items().stream().map(item -> new PromotionService.CartLine(item.productId(), item.lineTotal())).toList();
        return promotions.quote(body.code(), lines, customer == null ? null : customer.id(),
                customer == null ? null : customer.email(), cart.currency());
    }
}
