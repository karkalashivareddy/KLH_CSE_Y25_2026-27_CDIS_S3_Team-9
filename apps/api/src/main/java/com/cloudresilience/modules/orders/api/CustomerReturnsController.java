package com.cloudresilience.modules.orders.api;

import com.cloudresilience.modules.identity.application.UserPrincipal;
import com.cloudresilience.modules.orders.application.CustomerReturnService;
import com.cloudresilience.modules.orders.application.CustomerReturnService.RequestedLine;
import com.cloudresilience.modules.orders.application.CustomerReturnService.ReturnRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/v1/account/returns")
@PreAuthorize("hasRole('CUSTOMER')")
public class CustomerReturnsController {
    public record ItemInput(@NotNull UUID orderItemId, @Min(1) int quantity) {}
    public record CreateReturnRequest(@NotBlank @Size(max = 1000) String reason,
            @NotEmpty @Size(max = 50) List<@Valid ItemInput> items) {}

    private final CustomerReturnService returns;
    public CustomerReturnsController(CustomerReturnService returns) { this.returns = returns; }

    @GetMapping
    public List<ReturnRequest> list(@AuthenticationPrincipal UserPrincipal customer) {
        return returns.customerReturns(customer.id());
    }

    @PostMapping("/orders/{orderId}")
    public ReturnRequest request(@AuthenticationPrincipal UserPrincipal customer, @PathVariable UUID orderId,
            @RequestHeader("Idempotency-Key") @NotBlank @Size(max = 256) String idempotencyKey,
            @Valid @RequestBody CreateReturnRequest request) {
        return returns.request(customer.id(), orderId, idempotencyKey,
                request.reason(), request.items().stream().map(item -> new RequestedLine(item.orderItemId(), item.quantity())).toList());
    }
}
