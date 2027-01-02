package com.cloudresilience.modules.orders.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Bounded, database-backed order analytics. Order and refund dates are interpreted in UTC. */
@Service
public class AdminAnalyticsService {
    public record ProductPerformance(String sku, String productName, String currency, long quantity, BigDecimal netSales) {}
    public record CategoryPerformance(String category, String currency, long quantity, BigDecimal netSales) {}
    public record CurrencyPerformance(String currency, long paidOrders, BigDecimal capturedRevenue,
            BigDecimal refundedRevenue, BigDecimal netRevenue, BigDecimal averagePaidOrderValue) {}
    public record Report(LocalDate from, LocalDate through, String timeZone, long totalOrders, long deliveredOrders,
            long cancelledOrders, long paidOrders, long returnedOrders, Map<String, Long> byStatus,
            List<CurrencyPerformance> currencies, List<ProductPerformance> topProducts,
            List<CategoryPerformance> categories, long processingOrders, long shippedOrders,
            long activeDeliveryExceptions, long lowStockProducts) {}

    private final JdbcTemplate jdbc;

    public AdminAnalyticsService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public Report report(LocalDate requestedFrom, LocalDate requestedThrough) {
        LocalDate through = requestedThrough == null ? LocalDate.now(ZoneOffset.UTC) : requestedThrough;
        LocalDate from = requestedFrom == null ? through.minusDays(29) : requestedFrom;
        if (from.isAfter(through)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The start date must not be after the end date.");
        long days = java.time.temporal.ChronoUnit.DAYS.between(from, through) + 1;
        if (days > 366) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Analytics date ranges are limited to 366 days.");
        Timestamp start = Timestamp.from(from.atStartOfDay(ZoneOffset.UTC).toInstant());
        Timestamp end = Timestamp.from(through.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant());

        var totals = jdbc.queryForObject("""
                SELECT count(*) AS total_orders,
                       count(*) FILTER (WHERE o.status='DELIVERED') AS delivered_orders,
                       count(*) FILTER (WHERE o.status='CANCELLED') AS cancelled_orders,
                       count(DISTINCT p.order_id) FILTER (WHERE p.status='SUCCEEDED') AS paid_orders
                FROM customer_orders o LEFT JOIN payments p ON p.order_id=o.id
                WHERE o.created_at>=? AND o.created_at<?
                """, (rs, row) -> new Totals(rs.getLong("total_orders"), rs.getLong("delivered_orders"),
                rs.getLong("cancelled_orders"), rs.getLong("paid_orders")), start, end);
        List<CurrencyPerformance> currencies = jdbc.query("""
                SELECT p.currency,count(*) AS paid_orders,COALESCE(sum(p.amount),0) AS captured_revenue,
                       COALESCE(sum(p.refunded_amount),0) AS refunded_revenue
                FROM customer_orders o JOIN payments p ON p.order_id=o.id AND p.status='SUCCEEDED'
                WHERE o.created_at>=? AND o.created_at<?
                GROUP BY p.currency ORDER BY p.currency
                """, (rs, row) -> {
                    BigDecimal captured = rs.getBigDecimal("captured_revenue");
                    BigDecimal refunded = rs.getBigDecimal("refunded_revenue");
                    long paid = rs.getLong("paid_orders");
                    return new CurrencyPerformance(rs.getString("currency").trim(), paid, captured, refunded,
                            captured.subtract(refunded), captured.divide(BigDecimal.valueOf(paid), 2, RoundingMode.HALF_UP));
                }, start, end);
        List<Map.Entry<String, Long>> statusRows = jdbc.query("""
                SELECT status,count(*) AS total FROM customer_orders WHERE created_at>=? AND created_at<?
                GROUP BY status ORDER BY status
                """, (rs, row) -> Map.entry(rs.getString("status"), rs.getLong("total")), start, end);
        Map<String, Long> byStatus = statusRows.stream().collect(Collectors.toUnmodifiableMap(Map.Entry::getKey, Map.Entry::getValue));
        long returnedOrders = jdbc.queryForObject("""
                SELECT count(DISTINCT order_id) FROM customer_return_requests
                WHERE requested_at>=? AND requested_at<? AND status<>'REJECTED'
                """, Long.class, start, end);
        List<ProductPerformance> products = jdbc.query("""
                SELECT oi.sku_snapshot,oi.product_name_snapshot,p.currency,sum(oi.quantity) AS quantity,
                       COALESCE(sum(oi.line_total-oi.discount_amount),0) AS net_sales
                FROM order_items oi JOIN customer_orders o ON o.id=oi.order_id
                JOIN payments p ON p.order_id=o.id AND p.status='SUCCEEDED'
                WHERE o.created_at>=? AND o.created_at<?
                GROUP BY oi.sku_snapshot,oi.product_name_snapshot,p.currency
                ORDER BY net_sales DESC,quantity DESC,oi.sku_snapshot ASC,p.currency ASC LIMIT 10
                """, (rs, row) -> new ProductPerformance(rs.getString("sku_snapshot"),
                rs.getString("product_name_snapshot"), rs.getString("currency").trim(), rs.getLong("quantity"), rs.getBigDecimal("net_sales")), start, end);
        List<CategoryPerformance> categories = jdbc.query("""
                SELECT c.name AS category,p.currency,sum(oi.quantity) AS quantity,
                       COALESCE(sum(oi.line_total-oi.discount_amount),0) AS net_sales
                FROM order_items oi JOIN customer_orders o ON o.id=oi.order_id
                JOIN payments p ON p.order_id=o.id AND p.status='SUCCEEDED'
                JOIN products product ON product.id=oi.product_id
                JOIN categories c ON c.id=product.category_id
                WHERE o.created_at>=? AND o.created_at<?
                GROUP BY c.id,c.name,p.currency ORDER BY net_sales DESC,c.name ASC,p.currency ASC LIMIT 50
                """, (rs, row) -> new CategoryPerformance(rs.getString("category"), rs.getString("currency").trim(), rs.getLong("quantity"),
                rs.getBigDecimal("net_sales")), start, end);
        long processingOrders = jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE status='PROCESSING' AND created_at>=? AND created_at<?", Long.class, start, end);
        long shippedOrders = jdbc.queryForObject("SELECT count(*) FROM customer_orders WHERE status='SHIPPED' AND created_at>=? AND created_at<?", Long.class, start, end);
        long activeDeliveryExceptions = jdbc.queryForObject("""
                SELECT count(*) FROM order_fulfillments f JOIN customer_orders o ON o.id=f.order_id
                WHERE f.current_state='EXCEPTION' AND o.created_at>=? AND o.created_at<?
                """, Long.class, start, end);
        long lowStockProducts = jdbc.queryForObject("""
                SELECT count(*) FROM inventory i JOIN products p ON p.id=i.product_id
                WHERE p.status='ACTIVE' AND i.quantity_on_hand-i.quantity_reserved<=5
                """, Long.class);
        return new Report(from, through, "UTC", totals.total(), totals.delivered(), totals.cancelled(), totals.paid(),
                returnedOrders, byStatus, currencies, products, categories,
                processingOrders, shippedOrders, activeDeliveryExceptions, lowStockProducts);
    }

    private record Totals(long total, long delivered, long cancelled, long paid) {}
}
