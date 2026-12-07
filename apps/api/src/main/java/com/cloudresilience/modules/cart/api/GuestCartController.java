package com.cloudresilience.modules.cart.api;

import com.cloudresilience.modules.cart.application.CartService;
import com.cloudresilience.modules.cart.application.CartService.CartView;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/guest-cart")
public class GuestCartController {
    private static final String GUEST_KEY = "cloudresilienceGuestCart";
    private final CartService carts;

    public GuestCartController(CartService carts) { this.carts = carts; }

    @GetMapping
    @PreAuthorize("permitAll()")
    public CartView cart(HttpServletRequest request) {
        return carts.getGuest(key(request));
    }

    @PostMapping("/items")
    @PreAuthorize("permitAll()")
    public CartView add(HttpServletRequest request, @Valid @RequestBody CartController.ItemRequest input) {
        UUID key = key(request);
        if (key == null) {
            key = UUID.randomUUID();
            request.getSession(true).setAttribute(GUEST_KEY, key.toString());
        }
        return carts.addGuest(key, input.productId(), input.quantity());
    }

    @PatchMapping("/items/{itemId}")
    @PreAuthorize("permitAll()")
    public CartView update(HttpServletRequest request, @PathVariable UUID itemId,
            @Valid @RequestBody CartController.QuantityRequest input) {
        return carts.updateGuest(key(request), itemId, input.quantity());
    }

    @DeleteMapping("/items/{itemId}")
    @PreAuthorize("permitAll()")
    public CartView remove(HttpServletRequest request, @PathVariable UUID itemId) {
        return carts.removeGuest(key(request), itemId);
    }

    @DeleteMapping("/items")
    @PreAuthorize("permitAll()")
    public CartView clear(HttpServletRequest request) {
        return carts.clearGuest(key(request));
    }

    public static void clearSessionKey(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session != null) session.removeAttribute(GUEST_KEY);
    }

    public static UUID key(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session == null) return null;
        Object key = session.getAttribute(GUEST_KEY);
        return key instanceof String value ? UUID.fromString(value) : null;
    }
}
