package com.cloudresilience.modules.orders.api;

import com.cloudresilience.modules.cart.api.GuestCartController;
import com.cloudresilience.modules.orders.application.GuestCheckoutService;
import com.cloudresilience.modules.orders.application.OrderQueryService;
import com.cloudresilience.modules.orders.application.OrderViews.Order;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class GuestCheckoutController {
    private final GuestCheckoutService checkout;
    private final OrderQueryService queries;

    public GuestCheckoutController(GuestCheckoutService checkout, OrderQueryService queries) {
        this.checkout = checkout;
        this.queries = queries;
    }

    @PostMapping("/guest-checkout")
    @ResponseStatus(HttpStatus.CREATED)
    public GuestCheckoutService.Result checkout(HttpServletRequest request, HttpServletResponse response,
            @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody GuestCheckoutRequest body) {
        response.setHeader("Cache-Control", "no-store, private");
        UUID guestKey = GuestCartController.key(request);
        return checkout.checkout(guestKey, idempotencyKey, body);
    }

    /** Token is supplied in a POST body so it is not placed in browser history, referrers, or access-log paths. */
    @PostMapping("/guest-orders/access")
    public Order access(@Valid @RequestBody GuestOrderAccessRequest request, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store, private");
        return queries.guestOrderByAccessToken(request.accessToken());
    }
}
