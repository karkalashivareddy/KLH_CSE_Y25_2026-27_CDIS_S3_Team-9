package com.cloudresilience.modules.support.application;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SupportTicketService {
    public enum TicketStatus { OPEN, IN_PROGRESS, RESOLVED }
    public record Ticket(UUID id, String subject, String category, String message, TicketStatus status,
            OffsetDateTime createdAt, OffsetDateTime updatedAt) {}
    public record SupportPage<T>(List<T> content, int page, int size, long totalElements, int totalPages) {}

    private final JdbcTemplate jdbc;

    public SupportTicketService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional
    public Ticket create(UUID customerId, String subject, String category, String message) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO customer_support_tickets(id,customer_id,subject,category,message)
                VALUES(?,?,?,?,?)
                """, id, customerId, subject.strip(), category.strip(), message.strip());
        return customerTicket(customerId, id);
    }

    @Transactional(readOnly = true)
    public SupportPage<Ticket> customerTickets(UUID customerId, int page, int size) {
        validatePage(page, size);
        long total = jdbc.queryForObject("SELECT count(*) FROM customer_support_tickets WHERE customer_id=?",
                Long.class, customerId);
        List<Ticket> content = jdbc.query("""
                SELECT id,subject,category,message,status,created_at,updated_at
                FROM customer_support_tickets WHERE customer_id=?
                ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?
                """, (rs, row) -> map(rs), customerId, size, Math.multiplyExact(page, size));
        return page(content, page, size, total);
    }

    @Transactional(readOnly = true)
    public Ticket customerTicket(UUID customerId, UUID ticketId) {
        return find("SELECT id,subject,category,message,status,created_at,updated_at "
                + "FROM customer_support_tickets WHERE customer_id=? AND id=?", customerId, ticketId);
    }

    @Transactional(readOnly = true)
    public SupportPage<Ticket> adminTickets(int page, int size, TicketStatus status) {
        validatePage(page, size);
        String state = status == null ? null : status.name();
        long total = jdbc.queryForObject("""
                SELECT count(*) FROM customer_support_tickets
                WHERE (CAST(? AS VARCHAR) IS NULL OR status=?)
                """, Long.class, state, state);
        List<Ticket> content = jdbc.query("""
                SELECT id,subject,category,message,status,created_at,updated_at
                FROM customer_support_tickets WHERE (CAST(? AS VARCHAR) IS NULL OR status=?)
                ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?
                """, (rs, row) -> map(rs), state, state, size, Math.multiplyExact(page, size));
        return page(content, page, size, total);
    }

    @Transactional
    public Ticket transition(UUID ticketId, TicketStatus next) {
        Ticket current = find("SELECT id,subject,category,message,status,created_at,updated_at "
                + "FROM customer_support_tickets WHERE id=?", ticketId);
        if (current.status() == TicketStatus.RESOLVED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A resolved support ticket cannot be reopened.");
        if (current.status() == next) return current;
        jdbc.update("UPDATE customer_support_tickets SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                next.name(), ticketId);
        return find("SELECT id,subject,category,message,status,created_at,updated_at "
                + "FROM customer_support_tickets WHERE id=?", ticketId);
    }

    private Ticket find(String sql, Object... args) {
        return jdbc.query(sql, (rs, row) -> map(rs), args).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Support ticket not found."));
    }

    private static Ticket map(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Ticket(rs.getObject("id", UUID.class), rs.getString("subject"), rs.getString("category"),
                rs.getString("message"), TicketStatus.valueOf(rs.getString("status")),
                rs.getObject("created_at", OffsetDateTime.class), rs.getObject("updated_at", OffsetDateTime.class));
    }

    private static <T> SupportPage<T> page(List<T> content, int page, int size, long total) {
        return new SupportPage<>(content, page, size, total, (int) ((total + size - 1) / size));
    }

    private static void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Page must be non-negative and size must be between 1 and 100.");
        try { Math.multiplyExact(page, size); }
        catch (ArithmeticException overflow) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Page offset is too large.");
        }
    }
}
