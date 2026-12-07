package com.cloudresilience.modules.orders.application;

import com.cloudresilience.modules.events.application.OutboxWriter;
import com.cloudresilience.modules.events.domain.EventType;
import com.cloudresilience.modules.events.domain.OrderEventPayloads;
import com.cloudresilience.modules.orders.api.CheckoutRequest;
import com.cloudresilience.modules.orders.api.ShippingAddress;
import com.cloudresilience.modules.orders.domain.OrderStatus;
import com.cloudresilience.modules.orders.domain.PaymentStatus;
import com.cloudresilience.modules.orders.domain.DeliveryMethod;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Database transaction boundaries for checkout creation and payment finalization. */
@Service
public class CheckoutTransactionService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate jdbc;
    private final PricingCalculator pricing;
    private final OutboxWriter outbox;
    private final PromotionService promotions;

    public CheckoutTransactionService(JdbcTemplate jdbc, PricingCalculator pricing, OutboxWriter outbox,
            PromotionService promotions) {
        this.jdbc = jdbc;
        this.pricing = pricing;
        this.outbox = outbox;
        this.promotions = promotions;
    }

    public record PreparedCheckout(UUID orderId, UUID paymentId, UUID requestId, String orderNumber,
            BigDecimal amount, String currency, OrderStatus orderStatus, PaymentStatus paymentStatus) {}

    @Transactional
    public PreparedCheckout prepare(UUID customerId, String idempotencyKey, CheckoutRequest request) {
        requireDeliveryMethod(request == null ? null : request.deliveryMethod());
        Map<UUID, Integer> expected = canonicalItems(request);
        String requestHash = fingerprint(expected, request.shippingAddress(), request.deliveryMethod(), request.couponCode());
        jdbc.update("""
                INSERT INTO checkout_idempotency(id,customer_id,idempotency_key,request_hash,order_id)
                VALUES(?,?,?,?,NULL) ON CONFLICT (customer_id,idempotency_key) DO NOTHING
                """, UUID.randomUUID(), customerId, idempotencyKey, requestHash);
        var claims = jdbc.query("""
                SELECT id,request_hash,order_id FROM checkout_idempotency
                WHERE customer_id=? AND idempotency_key=? FOR UPDATE
                """, (rs, row) -> new Claim(rs.getObject("id", UUID.class), rs.getString("request_hash"),
                rs.getObject("order_id", UUID.class)), customerId, idempotencyKey);
        if (claims.isEmpty()) throw new IllegalStateException("Idempotency claim disappeared");
        Claim claim = claims.getFirst();
        if (!MessageDigest.isEqual(claim.requestHash().getBytes(StandardCharsets.US_ASCII), requestHash.getBytes(StandardCharsets.US_ASCII)))
            throw conflict("Idempotency key was already used with a different cart payload");
        if (claim.orderId() != null) return existing(claim.orderId());

        UUID cartId = lockActiveCart(customerId);
        List<CartLine> cartLines = loadCurrentCart(cartId);
        if (cartLines.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Cart is empty");
        Map<UUID, Integer> actual = new LinkedHashMap<>();
        cartLines.forEach(line -> actual.put(line.productId(), line.quantity()));
        if (!actual.equals(expected)) throw conflict("Cart changed; review the current cart before checkout");

        var pending = jdbc.query("SELECT id FROM customer_orders WHERE cart_id=? AND status='PENDING_PAYMENT' LIMIT 1",
                (rs, row) -> rs.getObject(1, UUID.class), cartId);
        if (!pending.isEmpty()) throw conflict("A checkout for this cart is already being processed");

        // Product/category locks prevent deactivation or repricing until the snapshot transaction commits.
        for (CartLine line : cartLines) {
            if (!"ACTIVE".equals(line.status()) || !line.categoryActive()) throw conflict("A cart product is no longer available");
        }

        List<PricingCalculator.PricedLine> priced = pricing.price(cartLines.stream()
                .map(line -> new PricingCalculator.PriceInput(line.unitPrice(), line.quantity())).toList());
        String currency = cartLines.getFirst().currency();
        if (cartLines.stream().anyMatch(line -> !currency.equals(line.currency())))
            throw conflict("Cart products must use the same currency");
        String customerEmail = jdbc.queryForObject("SELECT email FROM users WHERE id=?", String.class, customerId);
        PromotionService.Redemption redemption = promotions.redeemForCheckout(request.couponCode(), promotionLines(cartLines, priced),
                priced.stream().map(PricingCalculator.PricedLine::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2),
                customerId, customerEmail, currency);
        PricingCalculator.Totals totals = pricing.totals(priced, redemption.discountAmount());
        UUID orderId = UUID.randomUUID();
        UUID paymentId = UUID.randomUUID();
        UUID paymentRequestId = UUID.randomUUID();
        String orderNumber = newOrderNumber();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,cart_id,status,payment_status,subtotal,
                    discount_amount,tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash,
                    promotion_id,coupon_code_snapshot)
                VALUES(?,?,?,?,'PENDING_PAYMENT','PROCESSING',?,?,?,?,?,?,?,?,?,?)
                """, orderId, orderNumber, customerId, cartId, totals.subtotal(), totals.discount(), totals.tax(),
                totals.shipping(), totals.total(), currency, idempotencyKey, requestHash,
                redemption.applied() ? redemption.promotionId() : null, redemption.applied() ? redemption.code() : null);
        promotions.recordReservation(redemption, orderId, customerId, customerEmail);

        ShippingAddress address = request.shippingAddress();
        jdbc.update("""
                INSERT INTO order_shipping(order_id,recipient,line1,line2,city,region,postal_code,country_code,delivery_method,delivery_estimate)
                VALUES(?,?,?,?,?,?,?,?,?,?)
                """, orderId, address.recipient(), address.line1(), address.line2(), address.city(),
                address.region(), address.postalCode(), address.countryCode(), request.deliveryMethod().name(),
                request.deliveryMethod().snapshotEstimate());
        List<PricingCalculator.PricedLine> priceLines = priced;
        for (int index = 0; index < cartLines.size(); index++) {
            CartLine line = cartLines.get(index);
            PricingCalculator.PricedLine amount = priceLines.get(index);
            reserve(line, orderId, customerId);
            jdbc.update("""
                    INSERT INTO order_items(id,order_id,product_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_total,discount_amount)
                    VALUES(?,?,?,?,?,?,?,?,?)
                    """, UUID.randomUUID(), orderId, line.productId(), line.sku(), line.name(), amount.unitPrice(),
                    amount.quantity(), amount.lineTotal(), redemption.lineDiscounts().getOrDefault(line.productId(), BigDecimal.ZERO.setScale(2)));
        }
        jdbc.update("""
                INSERT INTO payments(id,order_id,request_id,provider,status,amount,currency)
                VALUES(?,?,?,'SIMULATED','PROCESSING',?,?)
                """, paymentId, orderId, paymentRequestId, totals.total(), currency);
        jdbc.update("""
                INSERT INTO order_status_history(id,order_id,from_status,to_status,actor_user_id,reason)
                VALUES(?,?,NULL,'PENDING_PAYMENT',?,'Checkout submitted; simulated payment processing')
                """, UUID.randomUUID(), orderId, customerId);
        jdbc.update("UPDATE checkout_idempotency SET order_id=? WHERE id=? AND order_id IS NULL", orderId, claim.id());
        return new PreparedCheckout(orderId, paymentId, paymentRequestId, orderNumber, totals.total(), currency,
                OrderStatus.PENDING_PAYMENT, PaymentStatus.PROCESSING);
    }

    /** Creates an order for the server-owned guest cart. Client-supplied line items are never accepted here. */
    @Transactional
    public PreparedCheckout prepareGuest(UUID guestKey, String email, String idempotencyKey,
            ShippingAddress address, DeliveryMethod deliveryMethod, String couponCode, String rawAccessToken) {
        if (guestKey == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Guest cart session is required");
        requireDeliveryMethod(deliveryMethod);
        if (address == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Shipping address is required");
        String normalizedEmail = email == null ? "" : email.strip().toLowerCase(java.util.Locale.ROOT);
        UUID cartId = lockGuestCart(guestKey);
        var priorClaims = jdbc.query("""
                SELECT id,request_hash,order_id FROM guest_checkout_idempotency
                WHERE guest_key=? AND idempotency_key=? FOR UPDATE
                """, (rs, row) -> new Claim(rs.getObject("id", UUID.class), rs.getString("request_hash"),
                rs.getObject("order_id", UUID.class)), guestKey, idempotencyKey);
        if (!priorClaims.isEmpty() && priorClaims.getFirst().orderId() != null) {
            Claim claim = priorClaims.getFirst();
            String replayHash = guestOrderFingerprint(claim.orderId(), normalizedEmail, address, deliveryMethod, couponCode);
            if (!sameHash(claim.requestHash(), replayHash))
                throw conflict("Idempotency key was already used with different checkout details");
            insertGuestAccessToken(claim.orderId(), rawAccessToken);
            return existing(claim.orderId());
        }

        List<CartLine> cartLines = loadCurrentCart(cartId);
        if (cartLines.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Cart is empty");
        Map<UUID, Integer> items = new LinkedHashMap<>();
        cartLines.forEach(line -> items.put(line.productId(), line.quantity()));
        String requestHash = guestFingerprint(items, address, normalizedEmail, deliveryMethod, couponCode);
        jdbc.update("""
                INSERT INTO guest_checkout_idempotency(id,guest_key,idempotency_key,request_hash,order_id)
                VALUES(?,?,?,?,NULL) ON CONFLICT (guest_key,idempotency_key) DO NOTHING
                """, UUID.randomUUID(), guestKey, idempotencyKey, requestHash);
        var claims = jdbc.query("""
                SELECT id,request_hash,order_id FROM guest_checkout_idempotency
                WHERE guest_key=? AND idempotency_key=? FOR UPDATE
                """, (rs, row) -> new Claim(rs.getObject("id", UUID.class), rs.getString("request_hash"),
                rs.getObject("order_id", UUID.class)), guestKey, idempotencyKey);
        if (claims.isEmpty()) throw new IllegalStateException("Guest idempotency claim disappeared");
        Claim claim = claims.getFirst();
        if (!sameHash(claim.requestHash(), requestHash))
            throw conflict("Idempotency key was already used with different cart or checkout details");
        if (claim.orderId() != null) {
            insertGuestAccessToken(claim.orderId(), rawAccessToken);
            return existing(claim.orderId());
        }

        var pending = jdbc.query("SELECT id FROM customer_orders WHERE cart_id=? AND status='PENDING_PAYMENT' LIMIT 1",
                (rs, row) -> rs.getObject(1, UUID.class), cartId);
        if (!pending.isEmpty()) throw conflict("A checkout for this cart is already being processed");
        for (CartLine line : cartLines) {
            if (!"ACTIVE".equals(line.status()) || !line.categoryActive())
                throw conflict("A cart product is no longer available");
        }
        List<PricingCalculator.PricedLine> priced = pricing.price(cartLines.stream()
                .map(line -> new PricingCalculator.PriceInput(line.unitPrice(), line.quantity())).toList());
        String currency = cartLines.getFirst().currency();
        if (cartLines.stream().anyMatch(line -> !currency.equals(line.currency())))
            throw conflict("Cart products must use the same currency");
        PromotionService.Redemption redemption = promotions.redeemForCheckout(couponCode, promotionLines(cartLines, priced),
                priced.stream().map(PricingCalculator.PricedLine::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2),
                null, normalizedEmail, currency);
        PricingCalculator.Totals totals = pricing.totals(priced, redemption.discountAmount());
        UUID orderId = UUID.randomUUID();
        UUID paymentId = UUID.randomUUID();
        UUID paymentRequestId = UUID.randomUUID();
        String orderNumber = newOrderNumber();
        jdbc.update("""
                INSERT INTO customer_orders(id,order_number,customer_id,guest_email,cart_id,status,payment_status,subtotal,
                    discount_amount,tax_amount,shipping_amount,total_amount,currency,idempotency_key,request_hash,
                    promotion_id,coupon_code_snapshot)
                VALUES(?,?,NULL,?,?,'PENDING_PAYMENT','PROCESSING',?,?,?,?,?,?,?,?,?,?)
                """, orderId, orderNumber, normalizedEmail, cartId, totals.subtotal(), totals.discount(), totals.tax(),
                totals.shipping(), totals.total(), currency, idempotencyKey, requestHash,
                redemption.applied() ? redemption.promotionId() : null, redemption.applied() ? redemption.code() : null);
        promotions.recordReservation(redemption, orderId, null, normalizedEmail);
        jdbc.update("""
                INSERT INTO order_shipping(order_id,recipient,line1,line2,city,region,postal_code,country_code,delivery_method,delivery_estimate)
                VALUES(?,?,?,?,?,?,?,?,?,?)
                """, orderId, address.recipient(), address.line1(), address.line2(), address.city(), address.region(),
                address.postalCode(), address.countryCode(), deliveryMethod.name(), deliveryMethod.snapshotEstimate());
        for (int index = 0; index < cartLines.size(); index++) {
            CartLine line = cartLines.get(index);
            PricingCalculator.PricedLine amount = priced.get(index);
            reserve(line, orderId, null);
            jdbc.update("""
                    INSERT INTO order_items(id,order_id,product_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_total,discount_amount)
                    VALUES(?,?,?,?,?,?,?,?,?)
                    """, UUID.randomUUID(), orderId, line.productId(), line.sku(), line.name(), amount.unitPrice(),
                    amount.quantity(), amount.lineTotal(), redemption.lineDiscounts().getOrDefault(line.productId(), BigDecimal.ZERO.setScale(2)));
        }
        jdbc.update("""
                INSERT INTO payments(id,order_id,request_id,provider,status,amount,currency)
                VALUES(?,?,?,'SIMULATED','PROCESSING',?,?)
                """, paymentId, orderId, paymentRequestId, totals.total(), currency);
        jdbc.update("""
                INSERT INTO order_status_history(id,order_id,from_status,to_status,actor_user_id,actor_kind,reason)
                VALUES(?,?,NULL,'PENDING_PAYMENT',NULL,'GUEST','Guest checkout submitted; simulated payment processing')
                """, UUID.randomUUID(), orderId);
        jdbc.update("UPDATE guest_checkout_idempotency SET order_id=? WHERE id=? AND order_id IS NULL", orderId, claim.id());
        insertGuestAccessToken(orderId, rawAccessToken);
        return new PreparedCheckout(orderId, paymentId, paymentRequestId, orderNumber, totals.total(), currency,
                OrderStatus.PENDING_PAYMENT, PaymentStatus.PROCESSING);
    }

    @Transactional
    public void completePayment(UUID paymentId, PaymentGateway.PaymentResult result) {
        var payments = jdbc.query("""
                SELECT id,order_id,request_id,status FROM payments WHERE id=? FOR UPDATE
                """, (rs, row) -> new PaymentRow(rs.getObject("id", UUID.class), rs.getObject("order_id", UUID.class),
                rs.getObject("request_id", UUID.class), PaymentStatus.valueOf(rs.getString("status"))), paymentId);
        if (payments.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found");
        PaymentRow payment = payments.getFirst();
        if (payment.status() != PaymentStatus.PROCESSING) return;
        var orders = jdbc.query("""
                SELECT o.id,o.customer_id,o.cart_id,o.status,o.payment_status,o.order_number,o.total_amount,o.currency,
                       (SELECT count(*) FROM order_items oi WHERE oi.order_id=o.id) item_count
                FROM customer_orders o WHERE o.id=? FOR UPDATE
                """, (rs, row) -> new LockedOrder(rs.getObject("id", UUID.class), rs.getObject("customer_id", UUID.class),
                rs.getObject("cart_id", UUID.class), OrderStatus.valueOf(rs.getString("status")),
                PaymentStatus.valueOf(rs.getString("payment_status")), rs.getString("order_number"),
                rs.getBigDecimal("total_amount"), rs.getString("currency").trim(), rs.getInt("item_count")),
                payment.orderId());
        if (orders.isEmpty()) throw new IllegalStateException("Payment order is missing");
        LockedOrder order = orders.getFirst();
        if (order.status() != OrderStatus.PENDING_PAYMENT || order.paymentStatus() != PaymentStatus.PROCESSING) return;
        if (result.status() != PaymentStatus.SUCCEEDED && result.status() != PaymentStatus.DECLINED
                && result.status() != PaymentStatus.TIMED_OUT && result.status() != PaymentStatus.FAILED)
            throw new IllegalArgumentException("Unsupported simulator result");
        jdbc.update("UPDATE payments SET status=?,provider_reference=?,failure_category=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                result.status().name(), result.providerReference(), result.failureCategory(), paymentId);
        if (result.status() == PaymentStatus.SUCCEEDED) {
            promotions.settle(order.id(), true);
            jdbc.update("UPDATE customer_orders SET status='CONFIRMED',payment_status='SUCCEEDED',version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                    order.id());
            history(order.id(), OrderStatus.PENDING_PAYMENT, OrderStatus.CONFIRMED, order.customerId(), "Simulated payment succeeded");
            removePurchasedCartLines(order);
            outbox.append(EventType.ORDER_PLACED, order.id(), OrderEventPayloads.order(order.id(), order.customerId(),
                    order.orderNumber(), OrderStatus.CONFIRMED, PaymentStatus.SUCCEEDED, order.totalAmount(),
                    order.currency(), order.itemCount()), order.id(), null);
        } else {
            promotions.settle(order.id(), false);
            releaseReservations(order.id(), order.customerId(), "Order payment failed");
            jdbc.update("UPDATE customer_orders SET status='PAYMENT_FAILED',payment_status=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                    result.status().name(), order.id());
            history(order.id(), OrderStatus.PENDING_PAYMENT, OrderStatus.PAYMENT_FAILED, order.customerId(),
                    "Simulated payment " + result.status().name().toLowerCase(java.util.Locale.ROOT));
            outbox.append(EventType.ORDER_PAYMENT_FAILED, order.id(), OrderEventPayloads.order(order.id(),
                    order.customerId(), order.orderNumber(), OrderStatus.PAYMENT_FAILED, result.status(),
                    order.totalAmount(), order.currency(), order.itemCount()), order.id(), null);
        }
    }

    @Transactional
    public void releaseForOrder(UUID orderId, UUID actorId, String reason) {
        releaseReservations(orderId, actorId, reason);
    }

    @Transactional
    public void commitForOrder(UUID orderId, UUID actorId) {
        commitReservations(orderId, actorId);
    }

    private PreparedCheckout existing(UUID orderId) {
        var rows = jdbc.query("""
                SELECT o.id order_id,o.status order_status,o.payment_status,o.order_number,o.total_amount,o.currency,p.id payment_id,
                       p.request_id,p.status payment_state
                FROM customer_orders o JOIN payments p ON p.order_id=o.id WHERE o.id=?
                """, (rs, row) -> new PreparedCheckout(rs.getObject("order_id", UUID.class), rs.getObject("payment_id", UUID.class),
                rs.getObject("request_id", UUID.class), rs.getString("order_number"), rs.getBigDecimal("total_amount"), rs.getString("currency").trim(),
                OrderStatus.valueOf(rs.getString("order_status")), PaymentStatus.valueOf(rs.getString("payment_state"))), orderId);
        if (rows.isEmpty()) throw new IllegalStateException("Idempotent order or payment is missing");
        return rows.getFirst();
    }

    private UUID lockActiveCart(UUID customerId) {
        var rows = jdbc.query("SELECT id FROM carts WHERE user_id=? AND status='ACTIVE' FOR UPDATE",
                (rs, row) -> rs.getObject(1, UUID.class), customerId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Cart is empty");
        return rows.getFirst();
    }

    private UUID lockGuestCart(UUID guestKey) {
        var rows = jdbc.query("SELECT id FROM carts WHERE guest_key=? AND status='ACTIVE' FOR UPDATE",
                (rs, row) -> rs.getObject(1, UUID.class), guestKey);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Guest cart is empty");
        return rows.getFirst();
    }

    private List<CartLine> loadCurrentCart(UUID cartId) {
        return jdbc.query("""
                SELECT ci.product_id,ci.quantity,p.sku,p.name,p.price,p.currency,p.status,c.active
                FROM cart_items ci JOIN products p ON p.id=ci.product_id JOIN categories c ON c.id=p.category_id
                WHERE ci.cart_id=? ORDER BY ci.product_id FOR SHARE OF p,c
                """, (rs, row) -> new CartLine(rs.getObject("product_id", UUID.class), rs.getInt("quantity"),
                rs.getString("sku"), rs.getString("name"), rs.getBigDecimal("price"), rs.getString("currency").trim(),
                rs.getString("status"), rs.getBoolean("active")), cartId);
    }

    private void reserve(CartLine line, UUID orderId, UUID customerId) {
        var rows = jdbc.query("SELECT quantity_on_hand,quantity_reserved FROM inventory WHERE product_id=? FOR UPDATE",
                (rs, row) -> new InventoryRow(rs.getLong("quantity_on_hand"), rs.getLong("quantity_reserved")), line.productId());
        if (rows.isEmpty()) throw conflict("Inventory is not initialized for a cart product");
        InventoryRow current = rows.getFirst();
        if (current.onHand() - current.reserved() < line.quantity()) throw conflict("Insufficient available inventory");
        int changed = jdbc.update("UPDATE inventory SET quantity_reserved=quantity_reserved+?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE product_id=? AND quantity_on_hand-quantity_reserved>=?",
                line.quantity(), line.productId(), line.quantity());
        if (changed != 1) throw conflict("Insufficient available inventory");
        UUID reservationId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO inventory_reservations(id,product_id,quantity,status,created_by,actor_kind,order_id)
                VALUES(?,?,?,'RESERVED',?,?,?)
                """, reservationId, line.productId(), line.quantity(), customerId, actorKind(customerId), orderId);
        movement(line.productId(), "ORDER_RESERVATION", 0, line.quantity(), current.onHand(), current.onHand(),
                current.reserved(), current.reserved() + line.quantity(), "Order " + orderId + " inventory reserved", customerId, reservationId);
    }

    private void releaseReservations(UUID orderId, UUID actorId, String reason) {
        List<ReservationRow> reservations = jdbc.query("""
                SELECT id,product_id,quantity,status FROM inventory_reservations
                WHERE order_id=? ORDER BY product_id FOR UPDATE
                """, (rs, row) -> new ReservationRow(rs.getObject("id", UUID.class), rs.getObject("product_id", UUID.class),
                rs.getLong("quantity"), rs.getString("status")), orderId);
        for (ReservationRow reservation : reservations) {
            if (!"RESERVED".equals(reservation.status())) continue;
            InventoryRow inventory = lockInventory(reservation.productId());
            if (inventory.reserved() < reservation.quantity()) throw new IllegalStateException("Reservation exceeds reserved inventory");
            jdbc.update("UPDATE inventory SET quantity_reserved=quantity_reserved-?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE product_id=?",
                    reservation.quantity(), reservation.productId());
            jdbc.update("UPDATE inventory_reservations SET status='RELEASED',released_at=CURRENT_TIMESTAMP WHERE id=? AND status='RESERVED'",
                    reservation.id());
            movement(reservation.productId(), "ORDER_RESERVATION_RELEASE", 0, -reservation.quantity(), inventory.onHand(),
                    inventory.onHand(), inventory.reserved(), inventory.reserved() - reservation.quantity(), reason, actorId, reservation.id());
        }
    }

    private void commitReservations(UUID orderId, UUID actorId) {
        List<ReservationRow> reservations = jdbc.query("""
                SELECT id,product_id,quantity,status FROM inventory_reservations
                WHERE order_id=? ORDER BY product_id FOR UPDATE
                """, (rs, row) -> new ReservationRow(rs.getObject("id", UUID.class), rs.getObject("product_id", UUID.class),
                rs.getLong("quantity"), rs.getString("status")), orderId);
        if (reservations.isEmpty()) throw conflict("Order has no active inventory reservations");
        for (ReservationRow reservation : reservations) {
            if (!"RESERVED".equals(reservation.status())) throw conflict("Order inventory is no longer reserved");
            InventoryRow inventory = lockInventory(reservation.productId());
            if (inventory.reserved() < reservation.quantity() || inventory.onHand() < reservation.quantity())
                throw new IllegalStateException("Reservation exceeds inventory");
            jdbc.update("UPDATE inventory SET quantity_on_hand=quantity_on_hand-?,quantity_reserved=quantity_reserved-?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE product_id=?",
                    reservation.quantity(), reservation.quantity(), reservation.productId());
            jdbc.update("UPDATE inventory_reservations SET status='COMMITTED',committed_at=CURRENT_TIMESTAMP WHERE id=? AND status='RESERVED'",
                    reservation.id());
            movement(reservation.productId(), "ORDER_COMMIT", -reservation.quantity(), -reservation.quantity(),
                    inventory.onHand(), inventory.onHand() - reservation.quantity(), inventory.reserved(),
                    inventory.reserved() - reservation.quantity(), "Order " + orderId + " moved to processing", actorId, reservation.id());
        }
    }

    private InventoryRow lockInventory(UUID productId) {
        var rows = jdbc.query("SELECT quantity_on_hand,quantity_reserved FROM inventory WHERE product_id=? FOR UPDATE",
                (rs, row) -> new InventoryRow(rs.getLong("quantity_on_hand"), rs.getLong("quantity_reserved")), productId);
        if (rows.isEmpty()) throw new IllegalStateException("Inventory row disappeared");
        return rows.getFirst();
    }

    private void removePurchasedCartLines(LockedOrder order) {
        if (order.cartId() == null) return;
        jdbc.query("SELECT id FROM carts WHERE id=? FOR UPDATE", (rs, row) -> rs.getObject(1, UUID.class), order.cartId());
        jdbc.update("""
                DELETE FROM cart_items ci USING order_items oi
                WHERE oi.order_id=? AND ci.cart_id=? AND ci.product_id=oi.product_id AND ci.quantity=oi.quantity
                """, order.id(), order.cartId());
        jdbc.update("UPDATE carts SET updated_at=CURRENT_TIMESTAMP WHERE id=?", order.cartId());
    }

    private void movement(UUID productId, String type, long quantityDelta, long reservedDelta,
            long previousQuantity, long newQuantity, long previousReserved, long newReserved,
            String reason, UUID actor, UUID reference) {
        jdbc.update("""
                INSERT INTO inventory_movements(id,product_id,movement_type,quantity_delta,reserved_delta,
                    previous_quantity,new_quantity,previous_reserved,new_reserved,reason,reference_id,performed_by,actor_kind)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, UUID.randomUUID(), productId, type, quantityDelta, reservedDelta, previousQuantity, newQuantity,
                previousReserved, newReserved, reason, reference, actor, actorKind(actor));
    }

    private void history(UUID orderId, OrderStatus from, OrderStatus to, UUID actor, String reason) {
        jdbc.update("INSERT INTO order_status_history(id,order_id,from_status,to_status,actor_user_id,actor_kind,reason) VALUES(?,?,?,?,?,?,?)",
                UUID.randomUUID(), orderId, from.name(), to.name(), actor, actorKind(actor), reason);
    }

    private String actorKind(UUID actor) { return actor == null ? "GUEST" : "USER"; }

    private void insertGuestAccessToken(UUID orderId, String rawToken) {
        jdbc.update("INSERT INTO guest_order_access_tokens(token_hash,order_id,expires_at) VALUES(?,?,CURRENT_TIMESTAMP + INTERVAL '30 days')",
                sha256(rawToken), orderId);
    }

    private String guestOrderFingerprint(UUID orderId, String email, ShippingAddress address, DeliveryMethod deliveryMethod, String couponCode) {
        var lines = jdbc.query("SELECT product_id,quantity FROM order_items WHERE order_id=? ORDER BY product_id",
                (rs, row) -> Map.entry(rs.getObject("product_id", UUID.class), rs.getInt("quantity")), orderId);
        var stored = jdbc.query("""
                SELECT guest_email,recipient,line1,line2,city,region,postal_code,country_code,delivery_method,delivery_estimate,coupon_code_snapshot
                FROM customer_orders o JOIN order_shipping s ON s.order_id=o.id WHERE o.id=? AND o.customer_id IS NULL
                """, (rs, row) -> new Object[] { rs.getString("guest_email"), new ShippingAddress(rs.getString("recipient"),
                rs.getString("line1"), rs.getString("line2"), rs.getString("city"), rs.getString("region"),
                rs.getString("postal_code"), rs.getString("country_code")), rs.getString("delivery_method"),
                rs.getString("delivery_estimate"), rs.getString("coupon_code_snapshot") }, orderId);
        if (stored.isEmpty() || !stored.getFirst()[0].equals(email) || !stored.getFirst()[1].equals(address)
                || !deliveryMethod.name().equals(stored.getFirst()[2])
                || !deliveryMethod.snapshotEstimate().equals(stored.getFirst()[3])
                || !java.util.Objects.equals(stored.getFirst()[4], couponCodeSnapshot(couponCode)))
            return "";
        Map<UUID, Integer> items = new LinkedHashMap<>();
        lines.forEach(line -> items.put(line.getKey(), line.getValue()));
        return guestFingerprint(items, address, email, deliveryMethod, couponCode);
    }

    private String guestFingerprint(Map<UUID, Integer> items, ShippingAddress address, String email, DeliveryMethod deliveryMethod, String couponCode) {
        String encoded = fingerprint(items, address, deliveryMethod, couponCode) + "|email|" + email.length() + ':' + email;
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(encoded.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("SHA-256 is unavailable", impossible);
        }
    }

    private boolean sameHash(String left, String right) {
        return right != null && left != null && MessageDigest.isEqual(left.getBytes(StandardCharsets.US_ASCII),
                right.getBytes(StandardCharsets.US_ASCII));
    }

    private String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("SHA-256 is unavailable", impossible);
        }
    }

    private Map<UUID, Integer> canonicalItems(CheckoutRequest request) {
        if (request == null || request.items() == null || request.items().isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Checkout requires cart line assertions");
        Map<UUID, Integer> values = new LinkedHashMap<>();
        request.items().stream().sorted(Comparator.comparing(line -> line.productId().toString())).forEach(line -> {
            if (values.putIfAbsent(line.productId(), line.quantity()) != null)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Checkout contains a duplicate product");
        });
        return values;
    }

    private String fingerprint(Map<UUID, Integer> items, ShippingAddress address, DeliveryMethod deliveryMethod, String couponCode) {
        String canonical = items.entrySet().stream().sorted(Map.Entry.comparingByKey())
                .map(entry -> entry.getKey() + ":" + entry.getValue()).collect(java.util.stream.Collectors.joining("\n"));
        if (address != null) {
            // Length prefixes keep punctuation and embedded separators unambiguous.
            var encoded = new StringBuilder(canonical).append("|shipping|");
            for (String field : List.of(address.recipient(), address.line1(), address.line2(), address.city(),
                    address.region(), address.postalCode(), address.countryCode())) {
                encoded.append(field.length()).append(':').append(field);
            }
            canonical = encoded.toString();
        }
        canonical = canonical + "|delivery|" + deliveryMethod.name();
        if (couponCode != null && !couponCode.isBlank()) canonical += "|coupon|" + normalizeCoupon(couponCode);
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("SHA-256 is unavailable", impossible);
        }
    }

    private void requireDeliveryMethod(DeliveryMethod deliveryMethod) {
        if (deliveryMethod == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A delivery method is required");
    }

    private String normalizeCoupon(String couponCode) {
        return couponCode == null || couponCode.isBlank() ? "" : couponCode.strip().toUpperCase(java.util.Locale.ROOT);
    }

    private String couponCodeSnapshot(String couponCode) {
        String normalized = normalizeCoupon(couponCode);
        return normalized.isEmpty() ? null : normalized;
    }

    private List<PromotionService.CartLine> promotionLines(List<CartLine> cartLines, List<PricingCalculator.PricedLine> priced) {
        if (cartLines.size() != priced.size()) throw new IllegalStateException("Cart pricing line mismatch");
        List<PromotionService.CartLine> result = new java.util.ArrayList<>(cartLines.size());
        for (int index = 0; index < cartLines.size(); index++)
            result.add(new PromotionService.CartLine(cartLines.get(index).productId(), priced.get(index).lineTotal()));
        return List.copyOf(result);
    }

    private String newOrderNumber() {
        byte[] bytes = new byte[12];
        RANDOM.nextBytes(bytes);
        return "CR-" + HexFormat.of().withUpperCase().formatHex(bytes);
    }

    private ResponseStatusException conflict(String message) { return new ResponseStatusException(HttpStatus.CONFLICT, message); }
    private record Claim(UUID id, String requestHash, UUID orderId) {}
    private record CartLine(UUID productId, int quantity, String sku, String name, BigDecimal unitPrice,
            String currency, String status, boolean categoryActive) {}
    private record InventoryRow(long onHand, long reserved) {}
    private record ReservationRow(UUID id, UUID productId, long quantity, String status) {}
    private record PaymentRow(UUID id, UUID orderId, UUID requestId, PaymentStatus status) {}
    private record LockedOrder(UUID id, UUID customerId, UUID cartId, OrderStatus status, PaymentStatus paymentStatus,
            String orderNumber, BigDecimal totalAmount, String currency, int itemCount) {}
}
