package com.cloudresilience.modules.events.application;

import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Data-minimized audit records for privileged business mutations. */
@Service
public class AdminAuditService {
    public record Entry(UUID id, UUID actorUserId, String action, String resourceType, String resourceId,
            String summary, UUID correlationId, java.time.Instant occurredAt) {}
    public record Page(List<Entry> content, int page, int limit, long totalElements, int totalPages) {}

    private final JdbcTemplate jdbc;
    public AdminAuditService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional
    public void record(UUID actorId, String action, String resourceType, String resourceId, String summary) {
        if (actorId == null) throw new IllegalArgumentException("An audit actor is required");
        String cleanAction = action.strip().toUpperCase(Locale.ROOT);
        String cleanResource = resourceType.strip().toUpperCase(Locale.ROOT);
        String cleanId = resourceId == null ? "" : resourceId.strip();
        String cleanSummary = summary == null ? "" : summary.strip();
        if (cleanId.isBlank() || cleanId.length() > 64 || cleanSummary.isBlank() || cleanSummary.length() > 180)
            throw new IllegalArgumentException("Audit resource and summary must be bounded and non-empty");
        jdbc.update("""
                INSERT INTO admin_audit_activity(id,actor_user_id,action,resource_type,resource_id,summary)
                VALUES(?,?,?,?,?,?)
                """, UUID.randomUUID(), actorId, cleanAction, cleanResource, cleanId, cleanSummary);
    }

    @Transactional(readOnly = true)
    public Page list(int requestedPage, int requestedLimit, String requestedAction, String requestedResource) {
        int page = Math.max(0, Math.min(requestedPage, 10_000));
        int limit = Math.max(1, Math.min(requestedLimit, 100));
        String action = normalizeFilter(requestedAction);
        String resource = normalizeFilter(requestedResource);
        long total = jdbc.queryForObject("""
                SELECT count(*) FROM admin_audit_activity
                WHERE (?::varchar IS NULL OR action=?) AND (?::varchar IS NULL OR resource_type=?)
                """, Long.class, action, action, resource, resource);
        List<Entry> rows = jdbc.query("""
                SELECT id,actor_user_id,action,resource_type,resource_id,summary,correlation_id,occurred_at
                FROM admin_audit_activity
                WHERE (?::varchar IS NULL OR action=?) AND (?::varchar IS NULL OR resource_type=?)
                ORDER BY occurred_at DESC,id DESC LIMIT ? OFFSET ?
                """, (rs, row) -> new Entry(rs.getObject("id", UUID.class), rs.getObject("actor_user_id", UUID.class),
                rs.getString("action"), rs.getString("resource_type"), rs.getString("resource_id"), rs.getString("summary"),
                rs.getObject("correlation_id", UUID.class), rs.getTimestamp("occurred_at").toInstant()),
                action, action, resource, resource, limit, Math.multiplyExact(page, limit));
        return new Page(rows, page, limit, total, total == 0 ? 0 : (int) ((total + limit - 1) / limit));
    }

    private static String normalizeFilter(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.strip().toUpperCase(Locale.ROOT);
        if (!normalized.matches("[A-Z][A-Z0-9_]{1,47}")) throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.BAD_REQUEST, "The audit filter is invalid.");
        return normalized;
    }
}
