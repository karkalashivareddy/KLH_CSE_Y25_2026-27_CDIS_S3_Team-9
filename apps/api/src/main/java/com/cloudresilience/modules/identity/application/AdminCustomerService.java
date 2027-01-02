package com.cloudresilience.modules.identity.application;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminCustomerService {
    public record CustomerSummary(UUID id, String email, String firstName, String lastName, boolean enabled,
            boolean accountLocked, Instant createdAt, Instant updatedAt, long orderCount, Instant lastOrderAt) {}
    public record OrderSummary(UUID id, String orderNumber, String status, String paymentStatus,
            BigDecimal totalAmount, String currency, Instant createdAt) {}
    public record CustomerDetail(CustomerSummary customer, List<OrderSummary> recentOrders) {}
    public record Page<T>(List<T> content, int page, int size, long totalElements, int totalPages) {}

    private static final String ORDER_STATS = """
            SELECT customer_id, count(*) AS order_count, max(created_at) AS last_order_at
            FROM customer_orders GROUP BY customer_id
            """;
    private final JdbcTemplate jdbc;

    public AdminCustomerService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public Page<CustomerSummary> search(int page, int size, String query, String status, String sort, String direction) {
        if (page < 0 || size < 1 || size > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid customer pagination");
        if (!("createdAt".equals(sort) || "email".equals(sort) || "name".equals(sort)
                || "orderCount".equals(sort) || "lastOrderAt".equals(sort))
                || !("asc".equalsIgnoreCase(direction) || "desc".equalsIgnoreCase(direction)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported customer sorting");
        String orderDirection = direction.toUpperCase(java.util.Locale.ROOT);
        String orderBy = switch (sort) {
            case "createdAt" -> "u.created_at " + orderDirection + ",u.id ASC";
            case "email" -> "u.email " + orderDirection + ",u.id ASC";
            case "name" -> "lower(u.last_name) " + orderDirection + ",lower(u.first_name) " + orderDirection + ",u.id ASC";
            case "orderCount" -> "COALESCE(os.order_count,0) " + orderDirection + ",u.id ASC";
            case "lastOrderAt" -> "os.last_order_at " + orderDirection + " NULLS LAST,u.id ASC";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported customer sorting");
        };
        StringBuilder where = new StringBuilder(" WHERE EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.name='CUSTOMER')");
        List<Object> args = new ArrayList<>();
        if (query != null && !query.isBlank()) {
            String pattern = "%" + query.strip().toLowerCase().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
            where.append(" AND (lower(u.email) LIKE ? ESCAPE '!' OR lower(u.first_name) LIKE ? ESCAPE '!' OR lower(u.last_name) LIKE ? ESCAPE '!')");
            args.add(pattern); args.add(pattern); args.add(pattern);
        }
        switch (status) {
            case "ALL" -> { }
            case "ENABLED" -> where.append(" AND u.enabled=true AND u.account_locked=false");
            case "DISABLED" -> where.append(" AND u.enabled=false AND u.account_locked=false");
            case "LOCKED" -> where.append(" AND u.account_locked=true");
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported customer status filter");
        }
        String joins = " FROM users u LEFT JOIN (" + ORDER_STATS + ") os ON os.customer_id=u.id";
        long count = jdbc.queryForObject("SELECT count(*)" + joins + where, args.toArray(), Long.class);
        String sql = "SELECT u.id,u.email,u.first_name,u.last_name,u.enabled,u.account_locked,u.created_at,u.updated_at,COALESCE(os.order_count,0) AS order_count,os.last_order_at" + joins + where
                + " ORDER BY " + orderBy + " LIMIT ? OFFSET ?";
        args.add(size); args.add((long) page * size);
        List<CustomerSummary> content = jdbc.query(sql, (rs, row) -> summary(rs), args.toArray());
        return new Page<>(content, page, size, count, (int) ((count + size - 1) / size));
    }

    @Transactional(readOnly = true)
    public CustomerDetail detail(UUID id) {
        CustomerSummary customer = jdbc.query("""
                SELECT u.id,u.email,u.first_name,u.last_name,u.enabled,u.account_locked,u.created_at,u.updated_at,
                       COALESCE(os.order_count,0) AS order_count,os.last_order_at
                FROM users u LEFT JOIN (SELECT customer_id,count(*) AS order_count,max(created_at) AS last_order_at
                                        FROM customer_orders GROUP BY customer_id) os ON os.customer_id=u.id
                WHERE u.id=? AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
                                         WHERE ur.user_id=u.id AND r.name='CUSTOMER')
                """, (rs, row) -> summary(rs), id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
        List<OrderSummary> orders = jdbc.query("""
                SELECT id,order_number,status,payment_status,total_amount,currency,created_at
                FROM customer_orders WHERE customer_id=? ORDER BY created_at DESC,id DESC LIMIT 10
                """, (rs, row) -> new OrderSummary(rs.getObject("id", UUID.class), rs.getString("order_number"),
                rs.getString("status"), rs.getString("payment_status"), rs.getBigDecimal("total_amount"),
                rs.getString("currency"), instant(rs, "created_at")), id);
        return new CustomerDetail(customer, orders);
    }

    private CustomerSummary summary(ResultSet rs, int row) throws SQLException { return summary(rs); }

    private CustomerSummary summary(ResultSet rs) throws SQLException {
        return new CustomerSummary(rs.getObject("id", UUID.class), rs.getString("email"), rs.getString("first_name"),
                rs.getString("last_name"), rs.getBoolean("enabled"), rs.getBoolean("account_locked"),
                instant(rs, "created_at"), instant(rs, "updated_at"), rs.getLong("order_count"), instant(rs, "last_order_at"));
    }

    private Instant instant(ResultSet rs, String column) throws SQLException {
        var value = rs.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }
}
