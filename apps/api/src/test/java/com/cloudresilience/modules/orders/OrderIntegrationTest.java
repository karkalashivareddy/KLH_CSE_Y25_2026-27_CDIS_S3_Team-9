package com.cloudresilience.modules.orders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.identity.domain.RoleName;
import com.cloudresilience.modules.orders.api.CheckoutRequest;
import com.cloudresilience.modules.orders.application.CheckoutService;
import com.cloudresilience.modules.orders.application.CheckoutTransactionService;
import com.cloudresilience.modules.orders.application.GuestCheckoutService;
import com.cloudresilience.modules.orders.api.GuestCheckoutRequest;
import com.cloudresilience.modules.orders.api.GuestCheckoutController;
import com.cloudresilience.modules.orders.application.OrderQueryService;
import com.cloudresilience.modules.orders.application.OrderWorkflowService;
import com.cloudresilience.modules.orders.application.FulfillmentService;
import com.cloudresilience.modules.orders.domain.IllegalOrderTransitionException;
import com.cloudresilience.modules.orders.domain.OrderStatus;
import com.cloudresilience.modules.orders.domain.PaymentStatus;
import com.cloudresilience.modules.orders.domain.DeliveryMethod;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import com.cloudresilience.modules.events.application.EventConsumptionService;
import com.cloudresilience.modules.events.application.EventEnvelopeCodec;
import com.cloudresilience.modules.events.application.OrderNotificationProjection;
import com.cloudresilience.modules.events.domain.EventEnvelope;
import com.cloudresilience.modules.events.domain.EventType;
import com.cloudresilience.modules.events.domain.OrderEventPayloads;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"app.messaging.enabled=false", "app.outbox.publisher.enabled=false"})
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
@EnabledIfSystemProperty(named = "runIntegrationTests", matches = "true")
class OrderIntegrationTest {
    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.7-alpine3.22");
    @Container static final GenericContainer<?> REDIS = new GenericContainer<>("redis:8.4.0-alpine3.22").withExposedPorts(6379);

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry p) {
        p.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        p.add("spring.datasource.username", POSTGRES::getUsername);
        p.add("spring.datasource.password", POSTGRES::getPassword);
        p.add("spring.session.store-type", () -> "redis");
        p.add("spring.data.redis.host", REDIS::getHost);
        p.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired CheckoutService checkout;
    @Autowired CheckoutTransactionService checkoutTransactions;
    @Autowired OrderQueryService queries;
    @Autowired OrderWorkflowService workflow;
    @Autowired FulfillmentService fulfillment;
    @Autowired MockMvc mvc;
    @Autowired GuestCheckoutService guestCheckout;
    @Autowired EventConsumptionService eventConsumption;
    @Autowired OrderNotificationProjection notifications;
    @Autowired EventEnvelopeCodec eventCodec;

    private UUID customer;
    private UUID otherCustomer;
    private UUID admin;
    private UUID product;
    private UUID category;
    private UUID cartId;
    private UUID guestKey;

    @BeforeEach
    void fixture() {
        customer = createUser("buyer");
        otherCustomer = createUser("other");
        admin = createUser("operator", "ADMIN");
        category = UUID.randomUUID();
        product = UUID.randomUUID();
        cartId = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        jdbc.update("INSERT INTO categories(id,name,slug,active) VALUES(?,?,?,true)", category, "Order test", "order-test-" + suffix);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,?,?,'ACTIVE')",
                product, "ORD-" + suffix.toUpperCase(), "Snapshot lamp", "snapshot-lamp-" + suffix, new BigDecimal("12.35"), category);
        jdbc.update("INSERT INTO inventory(id,product_id,quantity_on_hand,quantity_reserved) VALUES(?,?,10,0)", UUID.randomUUID(), product);
        jdbc.update("INSERT INTO carts(id,user_id,status) VALUES(?,?,'ACTIVE')", cartId, customer);
        jdbc.update("INSERT INTO cart_items(id,cart_id,product_id,quantity) VALUES(?,?,?,?)", UUID.randomUUID(), cartId, product, 2);
        guestKey = UUID.randomUUID();
        jdbc.update("INSERT INTO carts(id,guest_key,status) VALUES(?,?,'ACTIVE')", UUID.randomUUID(), guestKey);
        jdbc.update("INSERT INTO cart_items(id,cart_id,product_id,quantity) SELECT ?,id,?,3 FROM carts WHERE guest_key=?",
                UUID.randomUUID(), product, guestKey);
    }

    @Test
    void guestCheckoutPricesServerCartAndIssuesReusableHashedAccessToken() {
        var request = new GuestCheckoutRequest("  guest@example.test  ", shippingAddress(), DeliveryMethod.STANDARD_DEMO);
        var first = guestCheckout.checkout(guestKey, "00000000-0000-4000-8000-000000000001", request);
        assertThat(first.order().status()).isEqualTo(OrderStatus.CONFIRMED);
        assertThat(first.order().paymentStatus()).isEqualTo(PaymentStatus.SUCCEEDED);
        assertThat(first.order().guestEmail()).isEqualTo("guest@example.test");
        assertThat(first.order().deliveryMethod()).isEqualTo(DeliveryMethod.STANDARD_DEMO);
        assertThat(first.order().deliveryEstimate()).isEqualTo(DeliveryMethod.STANDARD_DEMO.snapshotEstimate());
        assertThat(first.order().shippingAmount()).isEqualByComparingTo("0.00");
        assertThat(first.order().items()).singleElement().satisfies(item -> {
            assertThat(item.productId()).isEqualTo(product);
            assertThat(item.quantity()).isEqualTo(3);
            assertThat(item.lineTotal()).isEqualByComparingTo("37.05");
        });
        assertThat(jdbc.queryForObject("SELECT customer_id IS NULL FROM customer_orders WHERE id=?", Boolean.class,
                first.order().id())).isTrue();
        assertThat(jdbc.queryForObject("SELECT actor_kind FROM order_status_history WHERE order_id=? ORDER BY created_at LIMIT 1",
                String.class, first.order().id())).isEqualTo("GUEST");
        assertThat(jdbc.queryForObject("SELECT actor_kind FROM inventory_reservations WHERE order_id=?",
                String.class, first.order().id())).isEqualTo("GUEST");
        String storedHash = jdbc.queryForObject("SELECT token_hash FROM guest_order_access_tokens WHERE order_id=?",
                String.class, first.order().id());
        assertThat(storedHash).hasSize(64).isNotEqualTo(first.accessToken());
        assertThat(queries.guestOrderByAccessToken(first.accessToken()).id()).isEqualTo(first.order().id());
        assertThat(queries.guestOrderByAccessToken(first.accessToken()).id()).isEqualTo(first.order().id());

        var replay = guestCheckout.checkout(guestKey, "00000000-0000-4000-8000-000000000001", request);
        assertThat(replay.order().id()).isEqualTo(first.order().id());
        assertThat(replay.accessToken()).isNotEqualTo(first.accessToken());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE id=?", Integer.class,
                first.order().id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM payments WHERE order_id=?", Integer.class,
                first.order().id())).isEqualTo(1);
        assertThat(queries.customerOrders(customer, 0, 20).content()).noneMatch(order -> order.id().equals(first.order().id()));
    }

    @Test
    void guestOrderAccessRejectsWrongAndExpiredTokensAndGuestIsSearchableByAdmin() {
        var result = guestCheckout.checkout(guestKey, "00000000-0000-4000-8000-000000000002",
                new GuestCheckoutRequest("guest-search@example.test", shippingAddress(), DeliveryMethod.STANDARD_DEMO));
        assertThat(catchThrowableOfType(() -> queries.guestOrderByAccessToken("A".repeat(43)), ResponseStatusException.class)
                .getStatusCode().value()).isEqualTo(404);
        assertThat(catchThrowableOfType(() -> queries.guestOrderByAccessToken("not-a-token"), ResponseStatusException.class)
                .getStatusCode().value()).isEqualTo(404);
        var adminPage = queries.adminOrders(0, 20, null, "guest-search@example.test");
        assertThat(adminPage.content()).anyMatch(order -> order.id().equals(result.order().id()));
        var tokenHash = jdbc.queryForObject("SELECT token_hash FROM guest_order_access_tokens WHERE order_id=?",
                String.class, result.order().id());
        jdbc.update("UPDATE guest_order_access_tokens SET expires_at=CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE token_hash=?",
                tokenHash);
        assertThat(catchThrowableOfType(() -> queries.guestOrderByAccessToken(result.accessToken()), ResponseStatusException.class)
                .getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void guestCheckoutStockFailureRollsBackClaimOrderAndReservation() {
        jdbc.update("UPDATE inventory SET quantity_on_hand=1 WHERE product_id=?", product);
        var failure = catchThrowableOfType(() -> guestCheckout.checkout(guestKey, "00000000-0000-4000-8000-000000000004",
                new GuestCheckoutRequest("guest@example.test", shippingAddress(), DeliveryMethod.STANDARD_DEMO)), ResponseStatusException.class);
        assertThat(failure.getStatusCode().value()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE cart_id=(SELECT id FROM carts WHERE guest_key=?)",
                Integer.class, guestKey)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM guest_checkout_idempotency WHERE guest_key=?", Integer.class, guestKey)).isZero();
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isZero();
    }

    @Test
    void guestCheckoutEndpointUsesSessionCartAndGuestEventsSkipAccountNotifications() throws Exception {
        // The MockMvc Spring Session filter does not adapt a MockHttpSession
        // into its Redis-backed repository. Verify the public route and exercise
        // its actual controller with a servlet session for the integrated path.
        mvc.perform(post("/api/v1/guest-checkout").with(csrf()).header("Idempotency-Key", "00000000-0000-4000-8000-000000000003")
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        MockHttpServletRequest servletRequest = new MockHttpServletRequest();
        servletRequest.getSession(true).setAttribute("cloudresilienceGuestCart", guestKey.toString());
        MockHttpServletResponse servletResponse = new MockHttpServletResponse();
        var checkoutResult = new GuestCheckoutController(guestCheckout, queries).checkout(servletRequest, servletResponse,
                "00000000-0000-4000-8000-000000000003", new GuestCheckoutRequest("api-guest@example.test", shippingAddress(), DeliveryMethod.STANDARD_DEMO));
        assertThat(servletResponse.getHeader("Cache-Control")).isEqualTo("no-store, private");
        assertThat(checkoutResult.order().guestEmail()).isEqualTo("api-guest@example.test");
        String tokenValue = checkoutResult.accessToken();
        assertThat(tokenValue).matches("[A-Za-z0-9_-]{43}");
        mvc.perform(post("/api/v1/guest-orders/access").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"accessToken\":\"" + tokenValue + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.guestEmail").value("api-guest@example.test"));

        UUID orderId = jdbc.queryForObject("SELECT id FROM customer_orders WHERE guest_email='api-guest@example.test'", UUID.class);
        UUID eventId = UUID.randomUUID();
        var envelope = new EventEnvelope(eventId, EventType.ORDER_PLACED.wireName(), EventType.CURRENT_VERSION,
                "CustomerOrder", orderId, java.time.Instant.now(), null, null,
                OrderEventPayloads.order(orderId, null, "CR-GUEST-EVENT", OrderStatus.CONFIRMED,
                        PaymentStatus.SUCCEEDED, new BigDecimal("37.05"), "USD", 1));
        assertThat(eventConsumption.consume(envelope, "guest-notifications.test", () -> notifications.project(envelope))).isTrue();
        assertThat(eventConsumption.consume(envelope, "guest-notifications.test", () -> notifications.project(envelope))).isFalse();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM processed_events WHERE event_id=?", Integer.class, eventId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM in_app_notifications WHERE event_id=?", Integer.class, eventId)).isZero();
        String payload = jdbc.queryForObject("SELECT payload::text FROM outbox_events WHERE aggregate_id=? AND event_type='OrderPlaced'",
                String.class, orderId);
        assertThat(payload).contains("GUEST").doesNotContain("customerId").doesNotContain("api-guest@example.test");
    }

    @Test
    void missingShippingAddressRejectsCheckoutBeforeWrites() throws Exception {
        mvc.perform(post("/api/v1/checkout").with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                .header("Idempotency-Key", "missing-address")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"items":[{"productId":"%s","quantity":2}]}
                        """.formatted(product)))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE customer_id=?", Integer.class, customer)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM checkout_idempotency WHERE customer_id=?", Integer.class, customer)).isZero();
    }

    @Test
    void missingDeliverySelectionRejectsCustomerAndGuestBeforeAnyCommerceSideEffects() {
        int ordersBefore = jdbc.queryForObject("SELECT count(*) FROM customer_orders", Integer.class);
        int paymentsBefore = jdbc.queryForObject("SELECT count(*) FROM payments", Integer.class);
        int reservationsBefore = jdbc.queryForObject("SELECT count(*) FROM inventory_reservations", Integer.class);
        int customerClaimsBefore = jdbc.queryForObject("SELECT count(*) FROM checkout_idempotency", Integer.class);
        int guestClaimsBefore = jdbc.queryForObject("SELECT count(*) FROM guest_checkout_idempotency", Integer.class);
        var customerFailure = catchThrowableOfType(() -> checkout.checkout(customer, "missing-delivery-customer",
                new CheckoutRequest(List.of(new CheckoutRequest.Line(product, 2)), shippingAddress(), null)), ResponseStatusException.class);
        assertThat(customerFailure.getStatusCode().value()).isEqualTo(400);
        var guestFailure = catchThrowableOfType(() -> guestCheckout.checkout(guestKey, "missing-delivery-guest",
                new GuestCheckoutRequest("guest@example.test", shippingAddress(), null)), ResponseStatusException.class);
        assertThat(guestFailure.getStatusCode().value()).isEqualTo(400);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders", Integer.class)).isEqualTo(ordersBefore);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM payments", Integer.class)).isEqualTo(paymentsBefore);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_reservations", Integer.class)).isEqualTo(reservationsBefore);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM checkout_idempotency", Integer.class)).isEqualTo(customerClaimsBefore);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM guest_checkout_idempotency", Integer.class)).isEqualTo(guestClaimsBefore);
    }

    @Test
    void shippingIsImmutableAndPartOfIdempotency() {
        var address = new com.cloudresilience.modules.orders.api.ShippingAddress(
                "Test Shopper", "17 Sample Road", null, "Hyderabad", null, "500001", "in");
        var payload = new CheckoutRequest(request(product, 2).items(), address, DeliveryMethod.STANDARD_DEMO);
        var order = checkout.checkout(customer, "ship-replay", payload);
        assertThat(queries.customerOrder(customer, order.id()).shippingAddress()).isEqualTo(address);
        assertThat(order.deliveryMethod()).isEqualTo(DeliveryMethod.STANDARD_DEMO);
        assertThat(order.deliveryEstimate()).isEqualTo(DeliveryMethod.STANDARD_DEMO.snapshotEstimate());
        assertThat(order.shippingAmount()).isEqualByComparingTo("0.00");
        assertThat(checkout.checkout(customer, "ship-replay", payload).id()).isEqualTo(order.id());
        assertThat(catchThrowableOfType(ResponseStatusException.class,
                () -> checkout.checkout(customer, "ship-replay", request(product, 2))).getStatusCode().value()).isEqualTo(409);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.update(
                "UPDATE order_shipping SET city='Changed' WHERE order_id=?", order.id()))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
        assertThat(queries.adminOrder(order.id()).shippingAddress().countryCode()).isEqualTo("IN");
    }

    @Test
    void customerPromotionQuoteAndCheckoutPersistExactDiscountAndEnforceOneUseLimit() throws Exception {
        mvc.perform(post("/api/v1/promotions/quote").with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"aurora10\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.applied").value(true))
                .andExpect(jsonPath("$.discountAmount").value(2.47)).andExpect(jsonPath("$.totalAfterDiscount").value(22.23));

        var order = checkout.checkout(customer, "coupon-customer-0001",
                new CheckoutRequest(List.of(new CheckoutRequest.Line(product, 2)), shippingAddress(), DeliveryMethod.STANDARD_DEMO, "aurora10"));
        assertThat(order.couponCode()).isEqualTo("AURORA10");
        assertThat(order.discountAmount()).isEqualByComparingTo("2.47");
        assertThat(order.totalAmount()).isEqualByComparingTo("22.23");
        assertThat(order.items()).singleElement().satisfies(item -> assertThat(item.discountAmount()).isEqualByComparingTo("2.47"));
        assertThat(jdbc.queryForObject("SELECT status FROM promotion_redemptions WHERE order_id=?", String.class, order.id())).isEqualTo("REDEEMED");

        jdbc.update("INSERT INTO cart_items(id,cart_id,product_id,quantity) VALUES(?,?,?,2)", UUID.randomUUID(), cartId, product);
        long orderCount = jdbc.queryForObject("SELECT count(*) FROM customer_orders", Long.class);
        var failure = catchThrowableOfType(() -> checkout.checkout(customer, "coupon-customer-0002",
                new CheckoutRequest(List.of(new CheckoutRequest.Line(product, 2)), shippingAddress(), DeliveryMethod.STANDARD_DEMO, "AURORA10")), ResponseStatusException.class);
        assertThat(failure.getStatusCode().value()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders", Long.class)).isEqualTo(orderCount);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM checkout_idempotency WHERE customer_id=? AND idempotency_key='coupon-customer-0002'", Integer.class, customer)).isZero();
    }

    @Test
    void guestPromotionCheckoutUsesSameServerRuleAndRecordsEmailScopedRedemption() {
        var result = guestCheckout.checkout(guestKey, "coupon-guest-0001",
                new GuestCheckoutRequest("guest-coupon@example.test", shippingAddress(), DeliveryMethod.STANDARD_DEMO, "AURORA10"));
        assertThat(result.order().couponCode()).isEqualTo("AURORA10");
        assertThat(result.order().subtotal()).isEqualByComparingTo("37.05");
        assertThat(result.order().discountAmount()).isEqualByComparingTo("3.71");
        assertThat(result.order().totalAmount()).isEqualByComparingTo("33.34");
        assertThat(jdbc.queryForObject("SELECT guest_email FROM promotion_redemptions WHERE order_id=?", String.class, result.order().id()))
                .isEqualTo("guest-coupon@example.test");
        assertThat(jdbc.queryForObject("SELECT sum(discount_amount) FROM order_items WHERE order_id=?", BigDecimal.class, result.order().id()))
                .isEqualByComparingTo(result.order().discountAmount());
    }

    @Test
    void invalidPromotionCreatesNoOrderReservationOrIdempotencyClaim() {
        long ordersBefore = jdbc.queryForObject("SELECT count(*) FROM customer_orders", Long.class);
        long reservationsBefore = jdbc.queryForObject("SELECT count(*) FROM inventory_reservations", Long.class);
        var failure = catchThrowableOfType(() -> checkout.checkout(customer, "00000000-0000-4000-8000-000000000005",
                new CheckoutRequest(List.of(new CheckoutRequest.Line(product, 2)), shippingAddress(), DeliveryMethod.STANDARD_DEMO, "NOTREAL")), ResponseStatusException.class);
        assertThat(failure.getStatusCode().value()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders", Long.class)).isEqualTo(ordersBefore);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_reservations", Long.class)).isEqualTo(reservationsBefore);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM checkout_idempotency WHERE customer_id=? AND idempotency_key='00000000-0000-4000-8000-000000000005'", Integer.class, customer)).isZero();
    }

    @Test
    void checkoutCreatesSnapshotsReservesAtomicallyAndClearsOnlyPurchasedCartLines() {
        var order = checkout.checkout(customer, "order-basic-0001", request(product, 2));
        assertThat(order.status()).isEqualTo(OrderStatus.CONFIRMED);
        assertThat(order.paymentStatus()).isEqualTo(PaymentStatus.SUCCEEDED);
        assertThat(order.orderNumber()).startsWith("CR-").hasSize(27);
        assertThat(order.items()).hasSize(1);
        assertThat(order.items().getFirst().sku()).startsWith("ORD-");
        assertThat(order.items().getFirst().productName()).isEqualTo("Snapshot lamp");
        assertThat(order.items().getFirst().unitPrice()).isEqualByComparingTo("12.35");
        assertThat(order.items().getFirst().lineTotal()).isEqualByComparingTo("24.70");
        assertThat(order.totalAmount()).isEqualByComparingTo("24.70");
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(2L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_reservations WHERE order_id=? AND status='RESERVED'", Integer.class, order.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cart_items WHERE cart_id=?", Integer.class, cartId)).isZero();
        jdbc.update("UPDATE products SET name='Renamed lamp',price=99.99,status='ARCHIVED' WHERE id=?", product);
        var historical = queries.customerOrder(customer, order.id());
        assertThat(historical.items().getFirst().productName()).isEqualTo("Snapshot lamp");
        assertThat(historical.items().getFirst().unitPrice()).isEqualByComparingTo("12.35");
    }

    @Test
    void insufficientSecondProductRollsBackFirstReservationOrderAndIdempotencyClaim() {
        UUID second = createProduct("1.00", 1);
        jdbc.update("INSERT INTO cart_items(id,cart_id,product_id,quantity) VALUES(?,?,?,?)", UUID.randomUUID(), cartId, second, 2);
        var failure = catchThrowableOfType(() -> checkout.checkout(customer, "order-atomic-0001",
                new CheckoutRequest(List.of(new CheckoutRequest.Line(product, 2), new CheckoutRequest.Line(second, 2)), shippingAddress(), DeliveryMethod.STANDARD_DEMO)),
                ResponseStatusException.class);
        assertThat(failure.getStatusCode().value()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isZero();
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, second)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE customer_id=?", Integer.class, customer)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM checkout_idempotency WHERE customer_id=?", Integer.class, customer)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE aggregate_id NOT IN (SELECT id FROM customer_orders)",
                Integer.class)).isZero();
    }

    @Test
    void orderLifecycleEmitsMinimalOutboxEventsInTheSameCommit() {
        var order = checkout.checkout(customer, "order-events-0001", request(product, 2));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE aggregate_id=? AND event_type='OrderPlaced'",
                Integer.class, order.id())).isEqualTo(1);
        String payload = jdbc.queryForObject("SELECT payload::text FROM outbox_events WHERE aggregate_id=? AND event_type='OrderPlaced'",
                String.class, order.id());
        assertThat(payload).contains(order.orderNumber()).contains("CONFIRMED")
                .doesNotContain("@example.test").doesNotContain("password").doesNotContain("JSESSIONID")
                .doesNotContain("csrf");

        workflow.cancelCustomerOrder(customer, order.id(), "Customer changed mind");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE aggregate_id=? AND event_type='OrderCancelled'",
                Integer.class, order.id())).isEqualTo(1);

        UUID lifecycleCustomer = createUser("lifecycle");
        createCart(lifecycleCustomer, product, 1);
        var lifecycle = checkout.checkout(lifecycleCustomer, "order-lifecycle-0001", request(product, 1));
        workflow.transitionAdmin(admin, lifecycle.id(), OrderStatus.PROCESSING, "packed");
        workflow.transitionAdmin(admin, lifecycle.id(), OrderStatus.SHIPPED, "handed to carrier");
        workflow.transitionAdmin(admin, lifecycle.id(), OrderStatus.DELIVERED, "delivered");
        assertThat(jdbc.query("SELECT event_type FROM outbox_events WHERE aggregate_id=? ORDER BY created_at,event_type",
                (rs, row) -> rs.getString(1), lifecycle.id()))
                .containsExactly("OrderPlaced", "OrderProcessingStarted", "OrderShipped", "OrderDelivered");
    }

    @Test
    void fulfillmentPersistsPickPackCarrierEventsAndAdvancesOrderExactlyOnce() throws Exception {
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(10L);
        var order = checkout.checkout(customer, "fulfillment-" + UUID.randomUUID(), request(product, 2));
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(10L);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(2L);
        workflow.transitionAdmin(admin, order.id(), OrderStatus.PROCESSING, "Begin fulfillment");
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(8L);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE reference_id IN (SELECT id FROM inventory_reservations WHERE order_id=?) AND movement_type='ORDER_COMMIT'", Integer.class, order.id())).isEqualTo(1);
        mvc.perform(patch("/api/v1/admin/orders/{id}/status", order.id())
                        .with(authentication(token(admin, RoleName.ADMIN))).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SHIPPED\"}"))
                .andExpect(status().isConflict());
        var started = fulfillment.start(admin, order.id());
        assertThat(started.state()).isEqualTo("ALLOCATED");
        assertThat(started.trackingNumber()).startsWith("CRS-");
        var repeatedStart = fulfillment.start(admin, order.id());
        assertThat(repeatedStart.id()).isEqualTo(started.id());
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(8L);
        var invalidSequence = catchThrowableOfType(() -> fulfillment.append(admin, order.id(), UUID.randomUUID(), "PACKED", "Skip pick", null), ResponseStatusException.class);
        assertThat(invalidSequence.getStatusCode()).isEqualTo(org.springframework.http.HttpStatus.CONFLICT);

        var pickedKey = UUID.randomUUID();
        fulfillment.append(admin, order.id(), pickedKey, "PICKED", "Picked", "Warehouse A");
        fulfillment.append(admin, order.id(), UUID.randomUUID(), "PACKED", "Packed", "Warehouse A");
        var transitKey = UUID.randomUUID();
        var inTransit = fulfillment.append(admin, order.id(), transitKey, "IN_TRANSIT", "Carrier accepted", "Hub 1");
        assertThat(inTransit.state()).isEqualTo("IN_TRANSIT");
        assertThat(queries.customerOrder(customer, order.id()).status()).isEqualTo(OrderStatus.SHIPPED);

        fulfillment.append(admin, order.id(), transitKey, "IN_TRANSIT", "Carrier accepted", "Hub 1");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_fulfillment_events WHERE fulfillment_id=? AND event_key=?",
                Integer.class, started.id(), transitKey)).isEqualTo(1);
        var reusedKey = catchThrowableOfType(() -> fulfillment.append(admin, order.id(), transitKey, "IN_TRANSIT", "Different event", "Hub 2"), ResponseStatusException.class);
        assertThat(reusedKey.getStatusCode()).isEqualTo(org.springframework.http.HttpStatus.CONFLICT);
        fulfillment.append(admin, order.id(), UUID.randomUUID(), "EXCEPTION", "Delivery attempt missed.", "Hub 2");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE aggregate_id=? AND event_type='ShipmentException'",
                Integer.class, order.id())).isEqualTo(1);
        UUID exceptionEventId = jdbc.queryForObject("SELECT id FROM outbox_events WHERE aggregate_id=? AND event_type='ShipmentException'", UUID.class, order.id());
        String exceptionPayload = jdbc.queryForObject("SELECT payload::text FROM outbox_events WHERE id=?", String.class, exceptionEventId);
        var exceptionEnvelope = eventCodec.decode(exceptionPayload.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        assertThat(eventConsumption.consume(exceptionEnvelope, "fulfillment-notifications.test", () -> notifications.project(exceptionEnvelope))).isTrue();
        assertThat(eventConsumption.consume(exceptionEnvelope, "fulfillment-notifications.test", () -> notifications.project(exceptionEnvelope))).isFalse();
        UUID notificationId = jdbc.queryForObject("SELECT id FROM in_app_notifications WHERE event_id=? AND customer_id=?", UUID.class, exceptionEventId, customer);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM in_app_notifications WHERE event_id=?", Integer.class, exceptionEventId)).isEqualTo(1);
        mvc.perform(post("/api/v1/notifications/{notificationId}/read", notificationId)
                        .with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf()))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT read_at FROM in_app_notifications WHERE id=?", java.sql.Timestamp.class, notificationId)).isNotNull();
        fulfillment.append(admin, order.id(), UUID.randomUUID(), "IN_TRANSIT", "Parcel moving again.", "Hub 2");
        var delivered = fulfillment.append(admin, order.id(), UUID.randomUUID(), "DELIVERED", "Delivered", "Doorstep");
        assertThat(delivered.state()).isEqualTo("DELIVERED");
        assertThat(queries.customerOrder(customer, order.id()).status()).isEqualTo(OrderStatus.DELIVERED);
        assertThat(fulfillment.forCustomer(customer, order.id()).events()).hasSize(7);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM admin_audit_activity WHERE resource_type='ORDER' AND resource_id=? AND action IN ('FULFILLMENT_STARTED','FULFILLMENT_EVENT_RECORDED')",
                Integer.class, order.id().toString())).isEqualTo(7);
        mvc.perform(get("/api/v1/orders/{id}/tracking", order.id()).with(authentication(token(customer, RoleName.CUSTOMER))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.trackingNumber").value(delivered.trackingNumber()))
                .andExpect(jsonPath("$.events.length()").value(7));
        mvc.perform(get("/api/v1/orders/{id}/tracking", order.id()).with(authentication(token(otherCustomer, RoleName.CUSTOMER))))
                .andExpect(status().isNotFound());
        assertThat(catchThrowableOfType(() -> fulfillment.forCustomer(otherCustomer, order.id()), ResponseStatusException.class)
                .getStatusCode()).isEqualTo(org.springframework.http.HttpStatus.NOT_FOUND);
    }

    @Test
    void adminAnalyticsUsesUtcOrderDatesAndPersistedPaymentSnapshots() throws Exception {
        var order = checkout.checkout(customer, "analytics-" + UUID.randomUUID(), request(product, 2));
        var reportDate = java.time.LocalDate.of(2099, 1, 1);
        jdbc.update("UPDATE customer_orders SET created_at=? WHERE id=?",
                java.sql.Timestamp.from(reportDate.atStartOfDay(java.time.ZoneOffset.UTC).toInstant()), order.id());
        var adminAuth = authentication(token(admin, RoleName.ADMIN));
        mvc.perform(get("/api/v1/admin/analytics").param("from", reportDate.toString()).param("through", reportDate.toString()).with(adminAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.timeZone").value("UTC"))
                .andExpect(jsonPath("$.totalOrders").value(1)).andExpect(jsonPath("$.paidOrders").value(1))
                .andExpect(jsonPath("$.currencies[0].capturedRevenue").value(24.70)).andExpect(jsonPath("$.currencies[0].refundedRevenue").value(0))
                .andExpect(jsonPath("$.currencies[0].netRevenue").value(24.70)).andExpect(jsonPath("$.currencies[0].averagePaidOrderValue").value(24.70))
                .andExpect(jsonPath("$.topProducts[0].sku").value(org.hamcrest.Matchers.startsWith("ORD-")))
                .andExpect(jsonPath("$.topProducts[0].quantity").value(2)).andExpect(jsonPath("$.topProducts[0].netSales").value(24.70));
        mvc.perform(get("/api/v1/admin/analytics").with(authentication(token(customer, RoleName.CUSTOMER))))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/analytics").param("from", reportDate.toString()).param("through", reportDate.minusDays(1).toString()).with(adminAuth))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/admin/analytics").param("from", reportDate.minusDays(366).toString()).param("through", reportDate.toString()).with(adminAuth))
                .andExpect(status().isBadRequest());
    }

    @Test
    void failedPaymentPersistsFailureAndReleasesEveryReservationOnce() {
        var prepared = checkoutTransactions.prepare(customer, "order-decline-0001", request(product, 2));
        checkoutTransactions.completePayment(prepared.paymentId(), new com.cloudresilience.modules.orders.application.PaymentGateway.PaymentResult(
                PaymentStatus.DECLINED, "SIM-DECLINE-1", "SIMULATED_DECLINE"));
        var failed = queries.customerOrder(customer, prepared.orderId());
        assertThat(failed.status()).isEqualTo(OrderStatus.PAYMENT_FAILED);
        assertThat(failed.paymentStatus()).isEqualTo(PaymentStatus.DECLINED);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isZero();
        assertThat(jdbc.queryForObject("SELECT status FROM inventory_reservations WHERE order_id=?", String.class, prepared.orderId())).isEqualTo("RELEASED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE reference_id=(SELECT id FROM inventory_reservations WHERE order_id=?) AND movement_type='ORDER_RESERVATION_RELEASE'",
                Integer.class, prepared.orderId())).isEqualTo(1);
        var replay = checkout.checkout(customer, "order-decline-0001", request(product, 2));
        assertThat(replay.id()).isEqualTo(prepared.orderId());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM payments WHERE order_id=?", Integer.class, prepared.orderId())).isEqualTo(1);
    }

    @Test
    void sameIdempotencyKeyReturnsOriginalOrderAndRejectsDifferentPayload() {
        var first = checkout.checkout(customer, "order-idempotent-0001", request(product, 2));
        var replay = checkout.checkout(customer, "order-idempotent-0001", request(product, 2));
        assertThat(replay.id()).isEqualTo(first.id());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE customer_id=?", Integer.class, customer)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_reservations WHERE order_id=?", Integer.class, first.id())).isEqualTo(1);
        var changed = catchThrowableOfType(() -> checkout.checkout(customer, "order-idempotent-0001", request(product, 3)),
                ResponseStatusException.class);
        assertThat(changed.getStatusCode().value()).isEqualTo(409);
    }

    @Test
    void concurrentDuplicateCheckoutCreatesOneOrderReservationAndLogicalPayment() throws Exception {
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var attempts = java.util.stream.IntStream.range(0, 2).mapToObj(index -> pool.submit(() -> {
                ready.countDown();
                if (!start.await(5, TimeUnit.SECONDS)) throw new AssertionError("barrier timed out");
                return checkout.checkout(customer, "order-race-key-0001", request(product, 2));
            })).toList();
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            var first = attempts.get(0).get(15, TimeUnit.SECONDS);
            var second = attempts.get(1).get(15, TimeUnit.SECONDS);
            assertThat(first.id()).isEqualTo(second.id());
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE customer_id=?", Integer.class, customer)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM payments WHERE order_id=(SELECT id FROM customer_orders WHERE customer_id=?)", Integer.class, customer)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_reservations WHERE order_id=(SELECT id FROM customer_orders WHERE customer_id=?)", Integer.class, customer)).isEqualTo(1);
    }

    @Test
    void competingCustomersCannotBuyTheSameFinalUnit() throws Exception {
        UUID secondCart = UUID.randomUUID();
        jdbc.update("UPDATE inventory SET quantity_on_hand=1 WHERE product_id=?", product);
        jdbc.update("INSERT INTO carts(id,user_id,status) VALUES(?,?,'ACTIVE')", secondCart, otherCustomer);
        jdbc.update("INSERT INTO cart_items(id,cart_id,product_id,quantity) VALUES(?,?,?,1)", UUID.randomUUID(), secondCart, product);
        jdbc.update("UPDATE cart_items SET quantity=1 WHERE cart_id=?", cartId);
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        var successes = new AtomicInteger();
        var conflicts = new AtomicInteger();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var attempts = List.of(
                    pool.submit(() -> { attemptCheckout(customer, "final-unit-customer-a-1", ready, start, successes, conflicts); return null; }),
                    pool.submit(() -> { attemptCheckout(otherCustomer, "final-unit-customer-b-1", ready, start, successes, conflicts); return null; }));
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            for (var attempt : attempts) attempt.get(15, TimeUnit.SECONDS);
        }
        assertThat(successes).hasValue(1);
        assertThat(conflicts).hasValue(1);
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(1L);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(1L);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_reservations WHERE product_id=? AND status='RESERVED'", Integer.class, product)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE product_id=? AND movement_type='ORDER_RESERVATION'", Integer.class, product)).isEqualTo(1);
    }

    @Test
    void cancellationReleasesOnceAndAdminProcessingConsumesOnce() {
        var cancelled = checkout.checkout(customer, "order-cancel-0001", request(product, 2));
        workflow.cancelCustomerOrder(customer, cancelled.id(), "Customer changed mind");
        assertThat(queries.customerOrder(customer, cancelled.id()).status()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(queries.customerPayment(customer, cancelled.id()).status()).isEqualTo(PaymentStatus.VOIDED);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isZero();
        assertThat(jdbc.queryForObject("SELECT status FROM inventory_reservations WHERE order_id=?", String.class, cancelled.id())).isEqualTo("RELEASED");
        assertThat(catchThrowableOfType(() -> workflow.cancelCustomerOrder(customer, cancelled.id(), "again"),
                IllegalOrderTransitionException.class)).isNotNull();
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(10L);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE reference_id=(SELECT id FROM inventory_reservations WHERE order_id=?) AND movement_type='ORDER_RESERVATION_RELEASE'",
                Integer.class, cancelled.id())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE aggregate_id=? AND event_type='OrderCancelled'",
                Integer.class, cancelled.id())).isEqualTo(1);

        // A second fixture/order demonstrates the consume transition independently.
        UUID processingCustomer = createUser("processing");
        UUID processingCart = createCart(processingCustomer, product, 3);
        var processing = checkout.checkout(processingCustomer, "order-process-0001", request(product, 3));
        workflow.transitionAdmin(admin, processing.id(), OrderStatus.PROCESSING, "Packed for fulfillment");
        assertThat(queries.customerOrder(processingCustomer, processing.id()).status()).isEqualTo(OrderStatus.PROCESSING);
        assertThat(jdbc.queryForObject("SELECT quantity_on_hand FROM inventory WHERE product_id=?", Long.class, product)).isEqualTo(7L);
        assertThat(jdbc.queryForObject("SELECT quantity_reserved FROM inventory WHERE product_id=?", Long.class, product)).isZero();
        assertThat(jdbc.queryForObject("SELECT status FROM inventory_reservations WHERE order_id=?", String.class, processing.id())).isEqualTo("COMMITTED");
        assertThat(catchThrowableOfType(() -> workflow.transitionAdmin(admin, processing.id(), OrderStatus.PROCESSING, "repeat"),
                IllegalOrderTransitionException.class)).isNotNull();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE reference_id=(SELECT id FROM inventory_reservations WHERE order_id=?) AND movement_type='ORDER_COMMIT'",
                Integer.class, processing.id())).isEqualTo(1);
        assertThat(processingCart).isNotNull();
    }

    @Test
    void apiEnforcesOwnershipRoleBoundariesAndCsrf() throws Exception {
        var ownOrder = checkout.checkout(customer, "order-access-0001", request(product, 2));
        mvc.perform(get("/api/v1/orders/{id}", ownOrder.id()).with(authentication(token(customer, RoleName.CUSTOMER))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.orderNumber").value(ownOrder.orderNumber()));
        mvc.perform(get("/api/v1/orders/{id}", ownOrder.id()).with(authentication(token(otherCustomer, RoleName.CUSTOMER))))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/admin/orders").with(authentication(token(customer, RoleName.CUSTOMER))))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/orders").with(authentication(token(admin, RoleName.ADMIN))))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/orders/{id}/cancel", ownOrder.id())
                        .with(authentication(token(customer, RoleName.CUSTOMER))).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"cancel\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/orders/{id}/cancel", ownOrder.id()).with(authentication(token(customer, RoleName.CUSTOMER))).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"customer request\"}"))
                .andExpect(status().isNoContent());
    }

    private void attemptCheckout(UUID buyer, String key, CountDownLatch ready, CountDownLatch start,
            AtomicInteger successes, AtomicInteger conflicts) throws Exception {
        ready.countDown();
        if (!start.await(5, TimeUnit.SECONDS)) throw new AssertionError("barrier timed out");
        try {
            checkout.checkout(buyer, key, request(product, 1));
            successes.incrementAndGet();
        } catch (ResponseStatusException failure) {
            if (failure.getStatusCode().value() == 409) conflicts.incrementAndGet();
            else throw failure;
        }
    }

    private UUID createProduct(String price, long stock) {
        UUID id = UUID.randomUUID();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        jdbc.update("INSERT INTO products(id,sku,name,slug,price,category_id,status) VALUES(?,?,?,?,?,?,'ACTIVE')",
                id, "ORD-" + suffix.toUpperCase(), "Additional item", "additional-item-" + suffix, new BigDecimal(price), category);
        jdbc.update("INSERT INTO inventory(id,product_id,quantity_on_hand) VALUES(?,?,?)", UUID.randomUUID(), id, stock);
        return id;
    }

    private UUID createCart(UUID user, UUID item, int quantity) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO carts(id,user_id,status) VALUES(?,?,'ACTIVE')", id, user);
        jdbc.update("INSERT INTO cart_items(id,cart_id,product_id,quantity) VALUES(?,?,?,?)", UUID.randomUUID(), id, item, quantity);
        return id;
    }

    private UUID createUser(String label) { return createUser(label, "CUSTOMER"); }
    private UUID createUser(String label, String role) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,email,password_hash,first_name,last_name,enabled,account_locked) VALUES(?,?,?,'Test','User',true,false)",
                id, label + "-" + id + "@example.test", "unused-test-hash");
        jdbc.update("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE name=?", id, role);
        return id;
    }

    private CheckoutRequest request(UUID productId, int quantity) {
        return new CheckoutRequest(List.of(new CheckoutRequest.Line(productId, quantity)), shippingAddress(), DeliveryMethod.STANDARD_DEMO);
    }

    private UsernamePasswordAuthenticationToken token(UUID id, RoleName role) {
        UserPrincipal principal = new UserPrincipal(id, "fixture@example.test", null, "Test", "User", true, false, List.of(role));
        return UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities());
    }
    private static com.cloudresilience.modules.orders.api.ShippingAddress shippingAddress() {
        return new com.cloudresilience.modules.orders.api.ShippingAddress(
                "Fixture Shopper", "10 Market Road", "", "Hyderabad", "", "500001", "IN");
    }
}
