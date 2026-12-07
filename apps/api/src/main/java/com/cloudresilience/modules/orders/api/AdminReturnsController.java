package com.cloudresilience.modules.orders.api;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.orders.application.CustomerReturnService;
import com.cloudresilience.modules.orders.application.CustomerReturnService.Decision;
import com.cloudresilience.modules.orders.application.CustomerReturnService.ReturnRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/v1/admin/returns")
@PreAuthorize("hasRole('ADMIN')")
public class AdminReturnsController {
    public record DecisionRequest(@NotNull Decision status, @Size(max = 500) String reason) {}

    private final CustomerReturnService returns;
    public AdminReturnsController(CustomerReturnService returns) { this.returns = returns; }

    @GetMapping
    public List<ReturnRequest> list(@RequestParam(defaultValue = "0") @Min(0) @Max(10_000) int page,
            @RequestParam(defaultValue = "50") @Min(1) @Max(100) int limit,
            @RequestParam(required = false) String status) {
        return returns.adminReturns(page, limit, status);
    }

    @PatchMapping("/{returnId}/status")
    public ReturnRequest decide(@AuthenticationPrincipal UserPrincipal admin, @PathVariable UUID returnId,
            @Valid @RequestBody DecisionRequest request) {
        return returns.decide(admin.id(), returnId, request.status(), request.reason());
    }
}
