package com.cloudresilience.modules.events.api;

import com.cloudresilience.modules.events.application.AdminAuditService;
import com.cloudresilience.modules.events.application.AdminAuditService.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/admin/audit-activity")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAuditController {
    private final AdminAuditService audit;
    public AdminAuditController(AdminAuditService audit) { this.audit = audit; }

    @GetMapping
    public Page activity(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int limit,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String resourceType) {
        if (page < 0 || page > 10_000 || limit < 1 || limit > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audit page and limit are outside the supported bounds.");
        if (action != null && !action.matches("[A-Za-z][A-Za-z0-9_]{1,47}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The audit action filter is invalid.");
        if (resourceType != null && !resourceType.matches("[A-Za-z][A-Za-z0-9_]{1,31}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The audit resource filter is invalid.");
        return audit.list(page, limit, action, resourceType);
    }
}
