package com.cloudresilience.modules.orders.application;

import com.cloudresilience.modules.health.CloudResilienceMetrics;
import com.cloudresilience.modules.orders.api.GuestCheckoutRequest;
import com.cloudresilience.modules.orders.application.OrderViews.Order;
import com.cloudresilience.modules.orders.domain.PaymentStatus;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Guest checkout is scoped to the server-owned HttpSession guest-cart key. */
@Service
public class GuestCheckoutService {
    private static final Pattern IDEMPOTENCY_KEY = Pattern.compile("[A-Za-z0-9._:-]{1,128}");
    private static final SecureRandom RANDOM = new SecureRandom();
    private final CheckoutTransactionService transactions;
    private final PaymentGateway gateway;
    private final OrderQueryService queries;
    private final CloudResilienceMetrics metrics;

    public GuestCheckoutService(CheckoutTransactionService transactions, PaymentGateway gateway,
            OrderQueryService queries, CloudResilienceMetrics metrics) {
        this.transactions = transactions;
        this.gateway = gateway;
        this.queries = queries;
        this.metrics = metrics;
    }

    public Result checkout(UUID guestKey, String idempotencyKey, GuestCheckoutRequest request) {
        if (guestKey == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Guest cart session is required");
        if (idempotencyKey == null || !IDEMPOTENCY_KEY.matcher(idempotencyKey).matches())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid Idempotency-Key header is required");
        if (request == null || request.shippingAddress() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Contact and shipping details are required");
        if (request.deliveryMethod() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A delivery method is required");

        String accessToken = newAccessToken();
        CheckoutTransactionService.PreparedCheckout prepared = transactions.prepareGuest(guestKey,
                request.email(), idempotencyKey, request.shippingAddress(), request.deliveryMethod(), request.couponCode(), accessToken);
        try {
            if (prepared.paymentStatus() == PaymentStatus.PROCESSING) {
                PaymentGateway.PaymentResult result;
                try {
                    result = gateway.process(new PaymentGateway.PaymentRequest(prepared.requestId(),
                            prepared.orderNumber(), prepared.amount(), prepared.currency()));
                } catch (RuntimeException simulatorFailure) {
                    result = new PaymentGateway.PaymentResult(PaymentStatus.FAILED,
                            "SIM-" + prepared.requestId().toString().toUpperCase(java.util.Locale.ROOT), "SIMULATOR_FAILURE");
                }
                transactions.completePayment(prepared.paymentId(), result);
            }
            Order order = queries.adminOrder(prepared.orderId());
            metrics.recordCheckout(order.paymentStatus() == PaymentStatus.SUCCEEDED);
            return new Result(order, accessToken);
        } catch (RuntimeException failure) {
            metrics.recordCheckout(false);
            throw failure;
        }
    }

    private String newAccessToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public record Result(Order order, String accessToken) {}
}
